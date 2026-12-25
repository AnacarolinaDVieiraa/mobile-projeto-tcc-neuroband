import React, { useState, useEffect } from 'react';
import { StyleSheet, View, Text, TouchableOpacity, Image, TextInput, ScrollView, ActivityIndicator, Dimensions, Linking, RefreshControl } from 'react-native';
import { BarChart } from 'react-native-chart-kit';
import FlashMessage, { showMessage } from "react-native-flash-message";
import { MaterialCommunityIcons, FontAwesome5 } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';

export default function App() {
  const [telaAtual, setTelaAtual] = useState('inicio');

  // PACIENTE 
  const [nome, setNome] = useState('');
  const [codigoDispositivo, setCodigoDispositivo] = useState(''); // Usado para o Nº do Quarto
  const [diagnostico, setDiagnostico] = useState('');
  const [medicamento, setMedicamento] = useState('');
  const [telefoneFamiliar, setTelefoneFamiliar] = useState('');
  const [idLogado, setIdLogado] = useState(null);

  // CUIDADOR / MÉDICO (tabela cadastro)
  const [modoPerfil, setModoPerfil] = useState('login'); // 'login' | 'cadastro'
  const [tipoPerfil, setTipoPerfil] = useState('cuidador'); // 'cuidador' | 'medico'
  const [nomeResp, setNomeResp] = useState('');
  const [emailResp, setEmailResp] = useState('');
  const [telefoneResp, setTelefoneResp] = useState('');
  const [senhaResp, setSenhaResp] = useState('');
  const [crmResp, setCrmResp] = useState('');
  const [idRespLogado, setIdRespLogado] = useState(null);

  // ALERTAS VISTOS PELO RESPONSÁVEL
  const [alertas, setAlertas] = useState([]);
  const [carregandoAlertas, setCarregandoAlertas] = useState(false);

  //VÍNCULO DE PACIENTE (RESPONSÁVEL)
  const [codigoVincular, setCodigoVincular] = useState('');
  const [vinculando, setVinculando] = useState(false);

  // TELA DE MEDICAMENTO/DIAGNÓSTICO (RESPONSÁVEL)
  const [codigoMedicamento, setCodigoMedicamento] = useState('');
  const [buscandoMedicamento, setBuscandoMedicamento] = useState(false);
  const [dadosMedicamento, setDadosMedicamento] = useState(null); // { paciente_nome, medicamento, diagnostico }

  // FUNÇÕES DE COMUNICAÇÃO ->(PACIENTE)

  function enviarAlerta(tipo) {
    if (!codigoDispositivo) {
      showMessage({ message: "Aviso", description: "Código do dispositivo não informado", type: "warning" });
      return;
    }

    fetch('http://127.0.0.1/sistema_neuroband2/salvar_alerta.php', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ mensagem: tipo, paciente_id: idLogado, dispositivo: codigoDispositivo }),
    })
    .then(async res => {
      const dados = await res.json().catch(() => ({}));
      if (!res.ok || !dados.sucesso) {
        throw new Error(dados.erro || 'erro');
      }
      showMessage({ message: "Pedido Enviado", description: "Aviso enviado ao responsável", type: "success" });
    })
    .catch((error) => {
      console.error("Erro ao enviar alerta:", error);
      showMessage({
        message: "Alerta não enviado",
        description: error.message === 'Failed to fetch' || error.message === 'Network request failed'
          ? "Verifique o servidor XAMPP."
          : error.message,
        type: "danger"
      });
    });
  }

  function acaoSalvar(tipoAcao) {
    if (nome === '' || codigoDispositivo === '') {
      showMessage({ message: "Aviso", description: "Preencha o Nome e o Quarto", type: "warning" });
      return;
    }
    if (tipoAcao === 'cadastro' && telefoneFamiliar.trim() === '') {
      showMessage({ message: "Aviso", description: "Informe o telefone de um familiar", type: "warning" });
      return;
    }

    const url = tipoAcao === 'login' ? 'login_paciente.php' : 'salvar_paciente.php';

    const corpoRequisicao = {
      nome: nome,
      dispositivo: codigoDispositivo,
      diagnostico: diagnostico,
      medicamento: medicamento,
      telefone_familiar: telefoneFamiliar
    };

    fetch(`http://127.0.0.1/sistema_neuroband2/${url}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(corpoRequisicao),
    })
    .then(res => {
      if (!res.ok && tipoAcao === 'login') {
         throw new Error('usuario_nao_encontrado');
      }
      return res.json();
    })
    .then(dados => {
      console.log("--- RESPOSTA DO PHP (paciente) ---");
      console.log(dados);

      if (dados.id || dados.sucesso || dados.status === 'success') {
        setIdLogado(dados.id || 1);
        setNome(dados.nome || nome);
        setDiagnostico(dados.diagnostico || diagnostico);
        setTelaAtual('alertas');
        showMessage({ message: "Acesso liberado!", type: "success" });
      } else {
        console.warn("PHP respondeu, mas não enviou o 'id'. Entrando em modo de teste...");

        setIdLogado(dados.id || 1);
        setTelaAtual('alertas');
        showMessage({
          message: "Aviso",
          description: "Acesso liberado!",
          type: "info"
        });
      }
    })
    .catch((error) => {
      console.error("Erro no fetch:", error);
      if (error.message === 'usuario_nao_encontrado') {
        showMessage({
          message: "Conta não Cadastrada",
          description: "Você ainda não possui cadastro. Por favor, cadastre-se.",
          type: "warning",
          duration: 4000
        });
      } else {
        showMessage({ message: "Erro ao conectar", description: "Verifique o servidor XAMPP.", type: "danger" });
      }
    });
  }

  // FUNÇÕES DE COMUNICAÇÃO ->(CUIDADOR / MÉDICO)

  function acaoSalvarResponsavel(tipoAcao) {
    const cadastro = tipoAcao === 'cadastroResp';
    const ehMedico = tipoPerfil === 'medico';

    if (cadastro) {
      if (!nomeResp || !emailResp || !telefoneResp || !senhaResp || (ehMedico && !crmResp)) {
        showMessage({
          message: "Aviso",
          description: ehMedico
            ? "Preencha Nome, E-mail, Telefone, Senha e CRM"
            : "Preencha Nome, E-mail, Telefone e Senha",
          type: "warning"
        });
        return;
      }
    } else if (!emailResp || !senhaResp) {
      showMessage({ message: "Aviso", description: "Preencha o E-mail e a Senha", type: "warning" });
      return;
    }

    const url = cadastro ? 'cadastro_usuario.php' : 'login_usuario.php';

    const corpo = cadastro
      ? {
          nome: nomeResp,
          email: emailResp,
          telefone: telefoneResp,
          senha: senhaResp,
          tipo_usuario: tipoPerfil,
          ...(ehMedico ? { crm: crmResp } : {})
        }
      : { email: emailResp, senha: senhaResp, tipo_usuario: tipoPerfil };

    fetch(`http://127.0.0.1/sistema_neuroband2/${url}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(corpo),
    })
    .then(async res => {
      const dados = await res.json().catch(() => ({}));
      if (!res.ok || !dados.sucesso) {
        throw new Error(dados.erro || 'erro');
      }
      return dados;
    })
    .then(dados => {
      setIdRespLogado(dados.id);
      setNomeResp(dados.nome || nomeResp);
      setSenhaResp('');
      showMessage({ message: "Acesso liberado!", type: "success" });
      setTelaAtual('painelResponsavel');
    })
    .catch((error) => {
      console.error("Erro no fetch:", error);
      showMessage({
        message: cadastro ? "Não foi possível cadastrar" : "Não foi possível entrar",
        description: error.message === 'Failed to fetch' || error.message === 'Network request failed'
          ? "Verifique o servidor XAMPP."
          : error.message,
        type: "danger",
        duration: 4000
      });
    });
  }

  // Busca os alertas dos pacientes vinculados ao responsável
  function buscarAlertas(silencioso) {
    if (!idRespLogado) return;
    if (!silencioso) setCarregandoAlertas(true);

    fetch('http://127.0.0.1/sistema_neuroband2/listar_alertas_responsavel.php', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ responsavel_id: idRespLogado }),
    })
    .then(res => res.json())
    .then(dados => {
      setAlertas(Array.isArray(dados) ? dados : (dados.alertas || []));
    })
    .catch((error) => {
      console.error("Erro ao buscar alertas:", error);
      if (!silencioso) {
        showMessage({ message: "Erro ao buscar alertas", description: "Verifique o servidor XAMPP.", type: "danger" });
      }
    })
    .finally(() => {
      if (!silencioso) setCarregandoAlertas(false);
    });
  }

  // Vincula um paciente (pelo código do dispositivo) ao responsável
  function vincularPaciente() {
    if (codigoVincular === '') {
      showMessage({ message: "Aviso", description: "Digite o código do paciente", type: "warning" });
      return;
    }
    if (!idRespLogado) return;

    setVinculando(true);

    fetch('http://127.0.0.1/sistema_neuroband2/vincular_paciente.php', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ responsavel_id: idRespLogado, dispositivo: codigoVincular }),
    })
    .then(res => {
      if (!res.ok) {
        throw new Error('vinculo_falhou');
      }
      return res.json();
    })
    .then(dados => {
      if (dados.sucesso) {
        showMessage({ message: "Paciente vinculado!", description: dados.paciente_nome || '', type: "success" });
        setCodigoVincular('');
        setTelaAtual('painelResponsavel');
        buscarAlertas(false);
      } else {
        showMessage({ message: "Não foi possível vincular", description: dados.erro || '', type: "warning" });
      }
    })
    .catch(() => {
      showMessage({ message: "Paciente não encontrado", description: "Confira o código do dispositivo.", type: "danger" });
    })
    .finally(() => setVinculando(false));
  }

  function vincularParaVerMedicamento() {
    if (codigoMedicamento === '') {
      showMessage({ message: "Aviso", description: "Digite o código do paciente", type: "warning" });
      return;
    }
    if (!idRespLogado) return;

    setBuscandoMedicamento(true);

    fetch('http://127.0.0.1/sistema_neuroband2/vincular_paciente.php', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ responsavel_id: idRespLogado, dispositivo: codigoMedicamento }),
    })
    .then(res => {
      if (!res.ok) {
        throw new Error('vinculo_falhou');
      }
      return res.json();
    })
    .then(dados => {
      if (dados.sucesso) {
        setDadosMedicamento({
          paciente_nome: dados.paciente_nome || '',
          medicamento: dados.medicamento || 'Não informado',
          diagnostico: dados.diagnostico || 'Não informado',
          telefone_familiar: dados.telefone_familiar || '',
          receitas: Array.isArray(dados.receitas) ? dados.receitas : []
        });
        setCodigoMedicamento('');
        setTelaAtual('medicamentoPaciente');
      } else {
        showMessage({ message: "Não foi possível vincular", description: dados.erro || '', type: "warning" });
      }
    })
    .catch(() => {
      showMessage({ message: "Paciente não encontrado", description: "Confira o código do dispositivo.", type: "danger" });
    })
    .finally(() => setBuscandoMedicamento(false));
  }

  useEffect(() => {
    if (telaAtual === 'painelResponsavel' && idRespLogado) {
      buscarAlertas(false);
      const intervalo = setInterval(() => buscarAlertas(true), 10000);
      return () => clearInterval(intervalo);
    }
  }, [telaAtual, idRespLogado]);

  function SoftButton({
    title,
    iconName,
    IconComponent,
    onPress,
    isEmergency
  }) {
    return (
      <TouchableOpacity
        style={[styles.button, isEmergency && styles.btnEmergencia]}
        onPress={onPress}
        activeOpacity={0.85}
        accessibilityRole="button"
        accessibilityLabel={title}
      >
        <View style={styles.iconeBotao}>
          <IconComponent
            name={iconName}
            size={28}
            color={isEmergency ? '#D32F2F' : '#5350D5'}
          />
        </View>

        <Text style={styles.buttonTitle} numberOfLines={1}>
          {title}
        </Text>
      </TouchableOpacity>
    );
  }

  // "2026-09-30 10:16:43" -> "30/09/2026 10:16"
  function formatarData(valor) {
    if (!valor) return '';
    const m = String(valor).match(/^(\d{4})-(\d{2})-(\d{2})(?:[ T](\d{2}):(\d{2}))?/);
    if (!m) return String(valor);
    return `${m[3]}/${m[2]}/${m[1]}` + (m[4] ? ` ${m[4]}:${m[5]}` : '');
  }

  function iconeDoAlerta(mensagem) {
    switch (mensagem) {
      case 'Fome': return { nome: 'food-apple', Componente: MaterialCommunityIcons };
      case 'Sede': return { nome: 'water', Componente: MaterialCommunityIcons };
      case 'Banheiro': return { nome: 'toilet', Componente: FontAwesome5 };
      case 'Emergência': return { nome: 'alert-circle', Componente: MaterialCommunityIcons };
      default: return { nome: 'bell', Componente: MaterialCommunityIcons };
    }
  }

  // Cor fixa por tipo de alerta (gráfico, legenda e ícones usam a mesma)
  function corAlerta(tipo) {
    switch (tipo) {
      case 'Emergência': return '#D32F2F';
      case 'Banheiro': return '#270763';
      case 'Sede': return '#7B5FC4';
      case 'Fome': return '#A78BE0';
      default: return '#9E9E9E';
    }
  }

  function CartaoAlerta({ item }) {
    const { nome: iconeNome, Componente } = iconeDoAlerta(item.mensagem);
    const isEmergencia = item.mensagem === 'Emergência';

    return (
      <View style={[styles.cartaoHistorico, isEmergencia && styles.cartaoHistoricoEmergencia]}>
        <View style={[styles.iconeAlertaCirculo, { backgroundColor: corAlerta(item.mensagem) }]}>
          <Componente name={iconeNome} size={20} color="#FFF" />
        </View>
        <View style={{ marginLeft: 14, flex: 1 }}>
          <Text style={styles.cartaoAlertaPaciente}>{item.paciente_nome || 'Paciente'}</Text>
          <Text style={styles.cartaoAlertaMensagem}>{item.mensagem}</Text>
        </View>
        {!!item.criado_em && (
          <Text style={styles.cartaoHistoricoData}>{formatarData(item.criado_em)}</Text>
        )}
      </View>
    );
  }

  // DADOS DO GRÁFICO 
  const contagemAlertas = alertas.reduce((acumulador, item) => {
    const tipo = item.mensagem || 'Outro';
    acumulador[tipo] = (acumulador[tipo] || 0) + 1;
    return acumulador;
  }, {});
  const tiposAlerta = Object.keys(contagemAlertas);
  const quantidadesAlerta = tiposAlerta.map((tipo) => contagemAlertas[tipo]);

  const chartConfigAlertas = {
    backgroundColor: '#FFFFFF',
    backgroundGradientFrom: '#FFFFFF',
    backgroundGradientTo: '#FFFFFF',

    decimalPlaces: 0,

    color: (opacity = 1) =>
      `rgba(39, 7, 99, ${opacity})`,

    labelColor: (opacity = 1) =>
      `rgba(80, 70, 110, ${opacity})`,

    barPercentage: 0.6,

    propsForBackgroundLines: {
      stroke: '#EEE8F8',
      strokeDasharray: '4 4'
    },

    propsForLabels: {
      fontSize: 11,
      fontWeight: '600'
    }
  };

const totalAlertas = quantidadesAlerta.reduce((soma, valor) => soma + valor, 0);
  const totalEmergencias = contagemAlertas['Emergência'] || 0;
  const pacientesUnicos = new Set(alertas.map((a) => a.paciente_nome || 'Paciente')).size;
  const larguraGrafico = Math.min(Dimensions.get('window').width - 72, 600);

  return (
    <View style={{ flex: 1, backgroundColor: '#FFF' }}>
      <FlashMessage position="top" />

      {/* TELA INICIAL */}
      {telaAtual === 'inicio' && (

        <View style={styles.containerCentro}>

          {/* ONDA DO RODAPÉ */}
          <Image
            source={require('./assets/onda.png')}
            style={styles.ondaRodape}
            resizeMode="cover"
            pointerEvents="none"
          />

          <Image source={require('./assets/logo.png')} style={styles.logoGrande} resizeMode="contain" />

          <Text style={styles.tituloApp}>Neuroband Connect</Text>
          <Text style={styles.subtituloApp}>Tecnologia aproximando o cuidado de você.</Text>

          <TouchableOpacity style={styles.btnPrincipal} onPress={() => setTelaAtual('identificacao')}>
            <Text style={styles.btnTexto}>ENTRAR COMO PACIENTE</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.btnPrincipal, styles.btnSecundario]}
            onPress={() => { setModoPerfil('login'); setTelaAtual('selecionarPerfil'); }}
          >
            <Text style={styles.btnTexto}>SELECIONAR PERFIL</Text>
          </TouchableOpacity>

          <TouchableOpacity onPress={() => setTelaAtual('cadastro')}>
            <Text style={styles.linkTexto}>Não possui conta? <Text style={{ fontWeight: 'bold', color:'#352064ff'}}>Cadastrar-se</Text></Text>
          </TouchableOpacity>

          <View style={styles.divisor} />

          <TouchableOpacity onPress={() => { setModoPerfil('cadastro'); setTelaAtual('selecionarPerfil'); }}>
            <Text style={styles.linkTexto2}>Cuidador ou médico sem conta? <Text style={{ fontWeight: 'bold', color:'#352064ff'}}>Cadastrar-se</Text></Text>
          </TouchableOpacity>

        </View>
      )}

      {/* TELAS DE IDENTIFICAÇÃO OU CADASTRO (PACIENTE) */}
      {(telaAtual === 'identificacao' || telaAtual === 'cadastro') && (
        <ScrollView contentContainerStyle={styles.container}>
          <TouchableOpacity onPress={() => setTelaAtual('inicio')} style={styles.btnHomeTopo}>
            <MaterialCommunityIcons name="home" size={28} color="#270763" />
          </TouchableOpacity>

          <Text style={styles.texto4}>{telaAtual === 'cadastro' ? 'Cadastro' : 'Identificação'}</Text>
          <Text style={styles.texto3}>Olá! Como você se chama?</Text>

          <TextInput
            style={styles.input}
            placeholder="Nome do Paciente"
            value={nome}
            onChangeText={setNome}
            placeholderTextColor="#999"
          />
          <TextInput
            style={styles.input}
            placeholder="Codigo do Dispositivo"
            value={codigoDispositivo}
            onChangeText={setCodigoDispositivo}
            keyboardType="numeric"
            placeholderTextColor="#999"
          />

          {telaAtual === 'cadastro' && (
            <TextInput
              style={styles.input}
              placeholder="Diagnóstico"
              value={diagnostico}
              onChangeText={setDiagnostico}
              placeholderTextColor="#999"
            />
          )}

          {telaAtual === 'cadastro' && (
            <TextInput
              style={styles.input}
              placeholder="Medicamento"
              value={medicamento}
              onChangeText={setMedicamento}
              placeholderTextColor="#999"
            />
          )}

          {telaAtual === 'cadastro' && (
            <TextInput
              style={styles.input}
              placeholder="Telefone de um familiar"
              value={telefoneFamiliar}
              onChangeText={setTelefoneFamiliar}
              keyboardType="phone-pad"
              placeholderTextColor="#999"
            />
          )}

          <TouchableOpacity style={styles.btnPrincipal} onPress={() => acaoSalvar(telaAtual === 'cadastro' ? 'cadastro' : 'login')}>
            <Text style={styles.btnTexto}>
              {telaAtual === 'cadastro' ? 'CADASTRAR E CONTINUAR' : 'SALVAR E CONTINUAR'}
            </Text>
          </TouchableOpacity>
        </ScrollView>
      )}

      {/* TELA -> SELECIONAR PERFIL (CUIDADOR OU MÉDICO) */}
      {telaAtual === 'selecionarPerfil' && (
        <ScrollView contentContainerStyle={styles.container}>
          <TouchableOpacity onPress={() => setTelaAtual('inicio')} style={styles.btnHomeTopo}>
            <MaterialCommunityIcons name="home" size={28} color="#270763" />
          </TouchableOpacity>

          <Text style={styles.texto4}>Selecione seu perfil</Text>
          <Text style={styles.texto3}>
            {modoPerfil === 'cadastro' ? 'Com qual perfil deseja se cadastrar?' : 'Com qual perfil deseja entrar?'}
          </Text>

          {[
            { tipo: 'cuidador', titulo: 'Cuidador', desc: 'Acompanho pacientes e recebo alertas', icone: 'account-heart' },
            { tipo: 'medico', titulo: 'Médico', desc: 'Profissional de saúde', icone: 'stethoscope' },
          ].map(p => (
            <TouchableOpacity
              key={p.tipo}
              style={styles.cartaoPerfil}
              activeOpacity={0.8}
              onPress={() => {
                setTipoPerfil(p.tipo);
                setTelaAtual(modoPerfil === 'cadastro' ? 'cadastroResp' : 'identificacaoResp');
              }}
            >
              <View style={styles.iconeAlertaCirculo}>
                <MaterialCommunityIcons name={p.icone} size={24} color="#FFF" />
              </View>
              <View style={{ marginLeft: 15, flex: 1 }}>
                <Text style={styles.cartaoAlertaPaciente}>{p.titulo}</Text>
                <Text style={styles.cartaoAlertaMensagem}>{p.desc}</Text>
              </View>
              <MaterialCommunityIcons name="chevron-right" size={24} color="#270763" />
            </TouchableOpacity>
          ))}
        </ScrollView>
      )}

      {/* TELAS LOGIN / CADASTRO (CUIDADOR OU MÉDICO) */}
      {(telaAtual === 'identificacaoResp' || telaAtual === 'cadastroResp') && (
        <ScrollView contentContainerStyle={styles.container}>
          <TouchableOpacity onPress={() => setTelaAtual('selecionarPerfil')} style={styles.btnHomeTopo}>
            <MaterialCommunityIcons name="arrow-left" size={28} color="#270763" />
          </TouchableOpacity>

          <Text style={styles.texto4}>{telaAtual === 'cadastroResp' ? 'Cadastro' : 'Identificação'}</Text>
          <Text style={styles.texto3}>
            {tipoPerfil === 'medico' ? 'Médico' : 'Cuidador'} — {telaAtual === 'cadastroResp' ? 'crie sua conta' : 'acesse sua conta'}
          </Text>

          {telaAtual === 'cadastroResp' && (
            <TextInput
              style={styles.input}
              placeholder="Nome completo"
              value={nomeResp}
              onChangeText={setNomeResp}
              placeholderTextColor="#999"
            />
          )}

          <TextInput
            style={styles.input}
            placeholder="E-mail"
            value={emailResp}
            onChangeText={setEmailResp}
            keyboardType="email-address"
            autoCapitalize="none"
            placeholderTextColor="#999"
          />

          {telaAtual === 'cadastroResp' && (
            <TextInput
              style={styles.input}
              placeholder="Telefone"
              value={telefoneResp}
              onChangeText={setTelefoneResp}
              keyboardType="phone-pad"
              placeholderTextColor="#999"
            />
          )}

          {telaAtual === 'cadastroResp' && tipoPerfil === 'medico' && (
            <TextInput
              style={styles.input}
              placeholder="CRM"
              value={crmResp}
              onChangeText={setCrmResp}
              autoCapitalize="characters"
              placeholderTextColor="#999"
            />
          )}

          <TextInput
            style={styles.input}
            placeholder="Senha"
            value={senhaResp}
            onChangeText={setSenhaResp}
            secureTextEntry
            placeholderTextColor="#999"
          />

          <TouchableOpacity
            style={styles.btnPrincipal}
            onPress={() => acaoSalvarResponsavel(telaAtual === 'cadastroResp' ? 'cadastroResp' : 'loginResp')}
          >
            <Text style={styles.btnTexto}>
              {telaAtual === 'cadastroResp' ? 'CADASTRAR E CONTINUAR' : 'ENTRAR'}
            </Text>
          </TouchableOpacity>
        </ScrollView>
      )}

      {/*TELA -> RESPONSÁVEL ADICIONA UM PACIENTE */}
      {telaAtual === 'vincularPaciente' && (
        <ScrollView contentContainerStyle={styles.container}>
          <TouchableOpacity onPress={() => setTelaAtual('painelResponsavel')} style={styles.btnHomeTopo}>
            <MaterialCommunityIcons name="arrow-left" size={28} color="#270763" />
          </TouchableOpacity>

          <Text style={styles.texto4}>Vincular Paciente</Text>
          <Text style={styles.texto3}>Digite o código do dispositivo do paciente que você acompanha.</Text>

          <TextInput
            style={styles.input}
            placeholder="Código do paciente"
            value={codigoVincular}
            onChangeText={setCodigoVincular}
            keyboardType="numeric"
            placeholderTextColor="#999"
          />

          <TouchableOpacity style={styles.btnPrincipal} onPress={vincularPaciente} disabled={vinculando}>
            <Text style={styles.btnTexto}>{vinculando ? 'VINCULANDO...' : 'VINCULAR'}</Text>
          </TouchableOpacity>
        </ScrollView>
      )}

      {/* TELA -> RESPONSÁVEL VINCULA PARA VER MEDICAMENTO/DIAGNÓSTICO */}
      {telaAtual === 'vincularMedicamento' && (
        <ScrollView contentContainerStyle={styles.container}>
          <TouchableOpacity onPress={() => setTelaAtual('painelResponsavel')} style={styles.btnHomeTopo}>
            <MaterialCommunityIcons name="arrow-left" size={28} color="#270763" />
          </TouchableOpacity>

          <Text style={styles.texto4}>Medicamento</Text>
          <Text style={styles.texto3}>Digite o código do dispositivo do paciente para consultar diagnóstico e medicamento.</Text>

          <TextInput
            style={styles.input}
            placeholder="Código do paciente"
            value={codigoMedicamento}
            onChangeText={setCodigoMedicamento}
            keyboardType="numeric"
            placeholderTextColor="#999"
          />

          <TouchableOpacity style={styles.btnPrincipal} onPress={vincularParaVerMedicamento} disabled={buscandoMedicamento}>
            <Text style={styles.btnTexto}>{buscandoMedicamento ? 'BUSCANDO...' : 'BUSCAR'}</Text>
          </TouchableOpacity>
        </ScrollView>
      )}

      {/* TELA -> RESULTADO: NOME, MEDICAMENTO, DIAGNÓSTICO E RECEITAS */}
      {telaAtual === 'medicamentoPaciente' && dadosMedicamento && (
        <ScrollView contentContainerStyle={styles.container} showsVerticalScrollIndicator={false}>
          <TouchableOpacity
            onPress={() => setTelaAtual('painelResponsavel')}
            style={styles.btnHomeTopo}
          >
            <MaterialCommunityIcons name="arrow-left" size={24} color="#270763" />
          </TouchableOpacity>

          <Text style={styles.texto4}>{dadosMedicamento.paciente_nome}</Text>
          <Text style={styles.texto3}>Informações do paciente</Text>

          <View style={styles.cartaoAlerta}>
            <View style={styles.iconeAlertaCirculo}>
              <MaterialCommunityIcons name="pill" size={22} color="#FFF" />
            </View>
            <View style={{ marginLeft: 15, flex: 1 }}>
              <Text style={styles.cartaoAlertaPaciente}>Medicamento</Text>
              <Text style={styles.cartaoAlertaMensagem}>{dadosMedicamento.medicamento}</Text>
            </View>
          </View>

          <View style={[styles.cartaoAlerta, { marginTop: 12 }]}>
            <View style={styles.iconeAlertaCirculo}>
              <MaterialCommunityIcons name="stethoscope" size={22} color="#FFF" />
            </View>
            <View style={{ marginLeft: 15, flex: 1 }}>
              <Text style={styles.cartaoAlertaPaciente}>Diagnóstico</Text>
              <Text style={styles.cartaoAlertaMensagem}>{dadosMedicamento.diagnostico}</Text>
            </View>
          </View>

          <TouchableOpacity
            style={[styles.cartaoAlerta, { marginTop: 12 }]}
            activeOpacity={dadosMedicamento.telefone_familiar ? 0.7 : 1}
            onPress={() => {
              if (dadosMedicamento.telefone_familiar) {
                Linking.openURL(`tel:${dadosMedicamento.telefone_familiar.replace(/[^0-9+]/g, '')}`);
              }
            }}
          >
            <View style={styles.iconeAlertaCirculo}>
              <MaterialCommunityIcons name="phone" size={22} color="#FFF" />
            </View>
            <View style={{ marginLeft: 15, flex: 1 }}>
              <Text style={styles.cartaoAlertaPaciente}>Telefone de um familiar</Text>
              <Text style={styles.cartaoAlertaMensagem}>
                {dadosMedicamento.telefone_familiar || 'Não informado'}
              </Text>
            </View>
          </TouchableOpacity>

          {/* RECEITAS PRESCRITAS PELO MÉDICO */}
          <Text style={styles.tituloSecaoReceita}>Receitas prescritas</Text>

          {dadosMedicamento.receitas.length === 0 ? (
            <View style={styles.cartaoAlerta}>
              <View style={styles.iconeAlertaCirculo}>
                <MaterialCommunityIcons name="file-document-outline" size={22} color="#FFF" />
              </View>
              <View style={{ marginLeft: 15, flex: 1 }}>
                <Text style={styles.cartaoAlertaMensagem}>Nenhuma receita prescrita para este paciente.</Text>
              </View>
            </View>
          ) : (
            dadosMedicamento.receitas.map((r, i) => (
              <View key={String(r.id_receita ?? i)} style={styles.cartaoReceita}>
                <View style={styles.receitaTopo}>
                  <View style={styles.iconeAlertaCirculo}>
                    <MaterialCommunityIcons name="file-document-outline" size={22} color="#FFF" />
                  </View>
                  <Text style={styles.receitaMedicamento}>{r.medicamento}</Text>
                </View>

                {[
                  ['Dosagem', r.dosagem],
                  ['Frequência', r.frequencia],
                  ['Duração', r.duracao],
                  ['Observações', r.observacoes],
                ].filter(([, valor]) => !!valor && String(valor).trim() !== '').map(([rotulo, valor]) => (
                  <View key={rotulo} style={styles.receitaLinha}>
                    <Text style={styles.receitaRotulo}>{rotulo}</Text>
                    <Text style={styles.receitaValor}>{valor}</Text>
                  </View>
                ))}

                <Text style={styles.receitaRodape}>
                  {r.medico_nome ? `Dr(a). ${r.medico_nome}` : 'Médico não informado'}
                  {r.data_criacao ? `  •  ${formatarData(r.data_criacao)}` : ''}
                </Text>
              </View>
            ))
          )}

          <TouchableOpacity
            style={[styles.btnPrincipal, { marginTop: 25, marginBottom: 20 }]}
            onPress={() => setTelaAtual('vincularMedicamento')}
          >
            <Text style={styles.btnTexto}>CONSULTAR OUTRO PACIENTE</Text>
          </TouchableOpacity>
        </ScrollView>
      )}

      {/* PAINEL DO RESPONSÁVEL — LISTA DE ALERTAS DOS PACIENTES */}
      {telaAtual === 'painelResponsavel' && (
        <ScrollView
          style={styles.painelFundo}
          contentContainerStyle={styles.painelConteudo}
          showsVerticalScrollIndicator={false}
          refreshControl={
            <RefreshControl
              refreshing={carregandoAlertas}
              onRefresh={() => buscarAlertas(false)}
              tintColor="#7C4DDB"
              colors={['#7C4DDB']}
            />
          }
        >
          {/* BARRA SUPERIOR */}
          <View style={styles.painelTopo}>
            <TouchableOpacity
              onPress={() => setTelaAtual('inicio')}
              style={styles.btnSair}
              accessibilityRole="button"
              accessibilityLabel="Sair"
            >
              <MaterialCommunityIcons name="logout" size={18} color="#270763" />
              <Text style={styles.btnSairTexto}>Sair</Text>
            </TouchableOpacity>

            <View style={styles.statusAoVivo}>
              <View style={styles.statusPonto} />
              <Text style={styles.statusTexto}>Atualização automática</Text>
            </View>
          </View>

          {/* CABEÇALHO COM SAUDAÇÃO E AÇÕES */}
          <LinearGradient
            colors={['#270763', '#7C4DDB', '#5639a2']}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={styles.headerAlertas}
          >
            <View style={styles.infoAlerta}>
              <Text style={styles.texto1}>Alertas</Text>

              <Text style={styles.texto2}>
                Olá, {nomeResp}
              </Text>

              <Text style={styles.textoalerta}>
                Acompanhe e gerencie os alertas dos pacientes
              </Text>
            </View>

            <View style={styles.acoesAlerta}>
              {[
                { rotulo: 'Vincular', icone: 'account-plus', acao: () => setTelaAtual('vincularPaciente') },
                { rotulo: 'Medicamentos', icone: 'pill', acao: () => setTelaAtual('vincularMedicamento') },
                { rotulo: 'Atualizar', icone: 'refresh', acao: () => buscarAlertas(false) },
              ].map(a => (
                <TouchableOpacity
                  key={a.rotulo}
                  onPress={a.acao}
                  style={styles.acaoItem}
                  activeOpacity={0.8}
                  accessibilityRole="button"
                  accessibilityLabel={a.rotulo}
                >
                  <View style={styles.acaoIcone}>
                    <MaterialCommunityIcons name={a.icone} size={22} color="#270763" />
                  </View>
                  <Text style={styles.acaoRotulo}>{a.rotulo}</Text>
                </TouchableOpacity>
              ))}
            </View>
          </LinearGradient>

          {carregandoAlertas && alertas.length === 0 ? (
            <ActivityIndicator size="large" color="#7C4DDB" style={{ marginTop: 40 }} />
          ) : alertas.length === 0 ? (
            <View style={styles.vazioContainer}>
              <MaterialCommunityIcons name="bell-off-outline" size={48} color="#C9BEE6" />
              <Text style={styles.vazioTexto}>Nenhum alerta no momento</Text>
            </View>
          ) : (
            <>
              {/* RESUMO */}
              <View style={styles.statsLinha}>
                {[
                  { rotulo: 'Total', valor: totalAlertas, cor: '#270763' },
                  { rotulo: 'Emergências', valor: totalEmergencias, cor: '#D32F2F' },
                  { rotulo: 'Pacientes', valor: pacientesUnicos, cor: '#270763' },
                ].map(s => (
                  <View key={s.rotulo} style={styles.statCard}>
                    <Text style={[styles.statValor, { color: s.cor }]}>{s.valor}</Text>
                    <Text style={styles.statRotulo}>{s.rotulo}</Text>
                  </View>
                ))}
              </View>

              {/* GRÁFICO */}
              <View style={styles.cartaoSecao}>
                <Text style={styles.tituloGrafico}>Visão geral</Text>
                <Text style={styles.subtituloSecao}>Alertas por tipo</Text>

                <BarChart
                  data={{
                    labels: tiposAlerta,
                    datasets: [{
                      data: quantidadesAlerta,
                      colors: tiposAlerta.map(
                        (tipo) => () => corAlerta(tipo)
                      )
                    }]
                  }}
                  width={larguraGrafico}
                  height={200}
                  fromZero
                  chartConfig={chartConfigAlertas}
                  withCustomBarColorFromData
                  flatColor
                  style={styles.grafico}
                />

                <View style={styles.legenda}>
                  {tiposAlerta.map((tipo) => (
                    <View key={tipo} style={styles.legendaItem}>
                      <View style={[styles.caixaCor, { backgroundColor: corAlerta(tipo) }]} />
                      <Text style={styles.legendaTexto}>
                        {tipo} · {contagemAlertas[tipo]} ({((contagemAlertas[tipo] / totalAlertas) * 100).toFixed(1)}%)
                      </Text>
                    </View>
                  ))}
                </View>
              </View>

              {/* HISTÓRICO */}
              <View style={styles.cabecalhoSecao}>
                <Text style={styles.tituloGrafico}>Histórico</Text>
                <Text style={styles.contadorSecao}>{alertas.length} registros</Text>
              </View>

              <View style={{ gap: 10 }}>
                {alertas.map((item, indice) => (
                  <CartaoAlerta key={String(item.id ?? indice)} item={item} />
                ))}
              </View>
            </>
          )}
        </ScrollView>
      )}

      {/* TELA DE ALERTAS / PEDIR AJUDA (PACIENTE) */}
      {telaAtual === 'alertas' && (
        <ScrollView
          style={{ flex: 1 }}
          contentContainerStyle={styles.container}
          showsVerticalScrollIndicator={false}
        >

          {/* Botão voltar */}
          <TouchableOpacity
            onPress={() => setTelaAtual('identificacao')}
            style={styles.btnHomeTopo}
          >
            <MaterialCommunityIcons
              name="arrow-left"
              size={24}
              color="#270763"
            />
          </TouchableOpacity>

          {/* CABEÇALHO PEDIR AJUDA */}
          <LinearGradient
            colors={['#270763', '#7C4DDB', '#5639a2']}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={styles.containerLogo}
          >
            <Image
              source={require('./assets/logo.png')}
              style={styles.logoPequena}
              resizeMode="contain"
            />

            <Text style={styles.textoajuda}>
              Pedir Ajuda
            </Text>

            <Text style={styles.textopaciente}>
              Paciente: {nome}
            </Text>

            <Text style={styles.textopaciente}>
              Diagnóstico: {diagnostico || 'Não informado'}
            </Text>

            <Text style={styles.textopaciente}>
              Código do dispositivo: {codigoDispositivo}
            </Text>
          </LinearGradient>

          {/* BOTÕES */}
          <View style={styles.buttonsList}>

            <SoftButton
              title="Alimentação"
              iconName="silverware-fork-knife"
              IconComponent={MaterialCommunityIcons}
              onPress={() => enviarAlerta('Fome')}
            />

            <SoftButton
              title="Hidratação"
              iconName="water-outline"
              IconComponent={MaterialCommunityIcons}
              onPress={() => enviarAlerta('Sede')}
            />

            <SoftButton
              title="Banheiro"
              iconName="toilet"
              IconComponent={MaterialCommunityIcons}
              onPress={() => enviarAlerta('Banheiro')}
            />

            <SoftButton
              title="Emergência"
              iconName="alert-octagon-outline"
              IconComponent={MaterialCommunityIcons}
              isEmergency
              onPress={() => enviarAlerta('Emergência')}
            />

          </View>

        </ScrollView>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flexGrow: 1,
    padding: 30,
    backgroundColor: '#e2dbf5'
  },

  // ===== PAINEL DO RESPONSÁVEL =====
  painelFundo: {
    flex: 1,
    backgroundColor: '#F4F1FB'
  },

  painelConteudo: {
    paddingHorizontal: 20,
    paddingTop: 48,
    paddingBottom: 40
  },

  painelTopo: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 16
  },

  btnSair: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: '#E3DDF5'
  },

  btnSairTexto: {
    marginLeft: 6,
    color: '#270763',
    fontWeight: '600',
    fontSize: 14
  },

  statusAoVivo: {
    flexDirection: 'row',
    alignItems: 'center'
  },

  statusPonto: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: '#2E9E5B',
    marginRight: 6
  },

  statusTexto: {
    fontSize: 12,
    color: '#6B6480'
  },

  acaoItem: {
    alignItems: 'center',
    marginRight: 22
  },

  acaoIcone: {
    width: 46,
    height: 46,
    borderRadius: 14,
    backgroundColor: '#EDE7F7',
    justifyContent: 'center',
    alignItems: 'center'
  },

  acaoRotulo: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '600',
    marginTop: 6
  },

  statsLinha: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 16
  },

  statCard: {
    width: '31.5%',
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    paddingVertical: 14,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#EAE4F7'
  },

  statValor: {
    fontSize: 24,
    fontWeight: 'bold'
  },

  statRotulo: {
    fontSize: 12,
    color: '#6B6480',
    marginTop: 2
  },

  cartaoSecao: {
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    padding: 16,
    marginBottom: 20,
    borderWidth: 1,
    borderColor: '#EAE4F7'
  },

  subtituloSecao: {
    fontSize: 12,
    color: '#6B6480',
    marginTop: 2,
    marginBottom: 12
  },

  cabecalhoSecao: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'baseline',
    marginBottom: 12
  },

  contadorSecao: {
    fontSize: 12,
    color: '#6B6480'
  },

  cartaoHistorico: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 14,
    borderWidth: 1,
    borderColor: '#EAE4F7'
  },

  cartaoHistoricoEmergencia: {
    backgroundColor: '#FDECEC',
    borderColor: '#F3B7B7'
  },

  cartaoHistoricoData: {
    fontSize: 11,
    color: '#8A8299',
    marginLeft: 8
  },

  // ONDA DO RODAPÉ DA TELA INICIAL (substitui as bolas roxas)
  ondaRodape: {
    position: 'absolute',
    bottom: -40,
    left: 0,
    width: '100%',
    height: 220,
  },

  containerCentro: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 30,
    paddingBottom: 110,
    backgroundColor: '#FFF'
  },

  headerSimples: {
    color: '#270763',
    fontWeight: 'bold',
    fontSize: 18
  },

  logoGrande: {
    width: 210,
    height: 210,
    marginBottom: 0,
  },

  logoPequena: {
    width: 150,
    height: 150,
    marginLeft: -50,
    marginBottom: -40,
  },

  tituloApp: {
    fontSize: 22,
    fontWeight: 'bold',
    color: '#270763',
    marginTop: -5,
  },

  subtituloApp: {
    fontSize: 13,
    color: '#393838',
    textAlign: 'center',
    marginVertical: 15,
    paddingHorizontal: 20
  },

  texto1: {
    fontSize: 26,
    fontWeight: 'bold',
    color: '#FFFFFF',
    marginBottom: 5
  },

  textoajuda: {
    fontSize: 26,
    fontWeight: 'bold',
    color: '#FFFFFF',
    marginBottom: 10,
  },

  textopaciente: {
    fontSize: 16,
    color: '#faf7f7',
    marginBottom: 4,
  },

  texto4: {
    fontSize: 25,
    fontWeight: 'bold',
    color: '#270763',
    marginBottom: 5,
    marginLeft: 10
  },

  texto2: {
    fontSize: 16,
    color: '#FFFFFF',
    marginBottom: 15
  },

  textoalerta: {
    fontSize: 14,
    color: '#FFFFFF',
    lineHeight: 20,
    marginBottom: 18
  },

  acoesAlerta: {
    flexDirection: 'row',
    alignItems: 'center'
  },

  texto3: {
    fontSize: 16,
    color: '#270763',
    marginBottom: 35,
    marginLeft: 10
  },

  input: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1.5,
    borderColor: '#270763',
    paddingHorizontal: 18,
    height: 58,
    borderRadius: 12,
    marginBottom: 15,
    fontSize: 16,
    color: '#270763'
  },

  btnPrincipal: {
    backgroundColor: '#7C4DDB',
    padding: 22,
    borderRadius: 12,
    width: '100%',
    alignItems: 'center',
    marginTop: 15
  },

  btnSecundario: {
    backgroundColor: '#A163E8'
  },

  btnTexto: {
    color: '#FFF',
    fontWeight: 'bold',
    fontSize: 14,
    letterSpacing: 0.5
  },

  linkTexto: {
    color: '#444',
    marginTop: 12,
    fontSize: 14
  },

  linkTexto2: {
    color: '#444',
    marginTop: 0,
    fontSize: 14
  },

  divisor: {
    height: 14
  },

  voltar: {
    marginTop: 40,
    marginBottom: 15
  },

  voltarTexto: {
    color: '#270763',
    fontWeight: 'bold',
    fontSize: 16
  },

  headerAlertas: {
    backgroundColor: '#270763',
    padding: 22,
    borderRadius: 20,
    marginBottom: 16
  },

  containerLogo: {
    backgroundColor: '#270763',
    padding: 25,
    borderRadius: 15,
    marginBottom: 30
  },

  infoAlerta: {
    width: '100%'
  },

  buttonsList: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    rowGap: 14,
    paddingBottom: 30,
  },

  button: {
    width: '48%',
    height: 130,
    borderRadius: 22,
    backgroundColor: '#7C4DDB',
    justifyContent: 'center',
    alignItems: 'center',
    shadowColor: '#3F33AF',
    shadowOpacity: 0.3,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 4 },
    elevation: 4,
  },

  btnEmergencia: {
    backgroundColor: '#D32F2F',
    shadowColor: '#D32F2F',
  },

  iconeBotao: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: '#FFFFFF',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 12,
  },

  buttonTitle: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '600',
    textAlign: 'center',
    paddingHorizontal: 8,
  },

  btnHomeTopo: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: '#EDE7F7',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 18
  },

  vazioContainer: {
    justifyContent: 'center',
    alignItems: 'center',
    paddingVertical: 60
  },

  vazioTexto: {
    color: '#8A8299',
    fontSize: 15,
    marginTop: 10
  },

  tituloGrafico: {
    fontSize: 17,
    fontWeight: 'bold',
    color: '#270763'
  },

  grafico: {
    alignSelf: 'center',
    marginBottom: 12
  },

  legenda: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8
  },

  legendaItem: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F4F1FB',
    borderRadius: 20,
    paddingHorizontal: 12,
    paddingVertical: 6
  },

  caixaCor: {
    width: 10,
    height: 10,
    borderRadius: 5,
    marginRight: 8
  },

  legendaTexto: {
    fontSize: 13,
    color: '#333'
  },

  cartaoAlerta: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F8F8F8',
    borderRadius: 15,
    padding: 18,
    elevation: 1
  },

  tituloSecaoReceita: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#270763',
    marginTop: 28,
    marginBottom: 12,
    marginLeft: 4
  },

  cartaoReceita: {
    backgroundColor: '#FFFFFF',
    borderRadius: 15,
    padding: 18,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: '#E3DDF5',
    elevation: 1
  },

  receitaTopo: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 12
  },

  receitaMedicamento: {
    flex: 1,
    marginLeft: 12,
    fontSize: 17,
    fontWeight: 'bold',
    color: '#270763'
  },

  receitaLinha: {
    marginBottom: 8
  },

  receitaRotulo: {
    fontSize: 11,
    fontWeight: 'bold',
    color: '#7B5FC4',
    textTransform: 'uppercase',
    letterSpacing: 0.5
  },

  receitaValor: {
    fontSize: 14,
    color: '#333',
    marginTop: 1
  },

  receitaRodape: {
    fontSize: 12,
    color: '#888',
    marginTop: 6,
    borderTopWidth: 1,
    borderTopColor: '#EEE',
    paddingTop: 8
  },

  cartaoPerfil: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderWidth: 1.5,
    borderColor: '#270763',
    borderRadius: 15,
    padding: 18,
    marginBottom: 15
  },

  iconeAlertaCirculo: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: '#270763',
    justifyContent: 'center',
    alignItems: 'center'
  },

  cartaoAlertaPaciente: {
    fontSize: 15,
    fontWeight: 'bold',
    color: '#270763'
  },

  cartaoAlertaMensagem: {
    fontSize: 14,
    color: '#444',
    marginTop: 2
  }
});
