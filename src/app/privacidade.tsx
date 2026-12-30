import { View } from 'react-native';

import { Screen, T } from '../components/ui';

type Section = { title: string; lines: string[] };

const PRIVACY: Section[] = [
  {
    title: 'O que fica só no seu aparelho',
    lines: [
      'Se você escolher guardar só neste aparelho, suas corridas, trajetos e anotações ficam apenas neste aparelho. Ninguém mais tem acesso. Se você desinstalar o app, elas se perdem.',
      'O lembrete de treino fica agendado só no celular.',
      'As fotos de capa das corridas ficam sempre só no aparelho, mesmo com a sincronização. Elas saem dele quando você compartilha ou baixa a imagem.',
    ],
  },
  {
    title: 'O que vai para a nuvem',
    lines: [
      'A nuvem vem ligada: o app envia sozinho e guardamos suas corridas, trajetos do GPS, metros de subida e descida, anotações e meta semanal. Na tela Início ou em Ajustes, você pode escolher guardar só neste aparelho.',
      'Se você criar um perfil, guardamos também nome, @, cidade e estado (se preencher), amizades, competições, ligas, bloqueios, denúncias e, se você entrou por um convite, quem convidou.',
      'Se você colocar uma foto de perfil, guardamos uma cópia pequena dela, sem o local onde foi feita. Ela é apagada quando você remove a foto ou apaga o perfil.',
      'O resultado das competições que valem medalha continua guardado mesmo que a competição seja apagada.',
      'Se você escolher aparecer para os amigos, o app avisa a nuvem, a cada 2 minutos, que a corrida continua. Esse aviso leva só a hora em que ela começou, nunca o lugar, e é apagado quando a corrida para ou, se o sinal cair, em até 3 dias. Quem incentivou quem também é apagado em até 3 dias. As reações às corridas ficam guardadas enquanto a corrida existir. Também guardamos em quais semanas você reagiu ou incentivou, para as missões.',
      'Se você ativar as notificações, guardamos o endereço que o navegador ou o aplicativo cria para enviar avisos a este aparelho. O envio passa pelo serviço do seu navegador, como Google ou Apple. No aplicativo Android, passa pelo Expo e pelo Google.',
      'No aplicativo Android, o GPS continua ligado com a tela apagada só durante uma gravação, e um aviso fixo no celular mostra isso.',
      'Se você entrar com o Google, guardamos só o número que identifica sua conta para este app. Não recebemos seu e-mail, seu nome, sua foto nem sua senha. O Google fica sabendo que você usou a conta para entrar no Corre Aí. Você pode desligar em Ajustes.',
      'Não pedimos telefone nem documento.',
    ],
  },
  {
    title: 'Quem vê o quê',
    lines: [
      'Seus amigos veem totais de distância, tempo, ritmo, número de corridas e a maior distância. Um selo mostra quantas corridas não vieram do GPS.',
      'Se você escolher aparecer, na tela Correr, seus amigos veem que você está correndo e há quanto tempo, e também a distância, o tempo, o ritmo, o dia e a hora das corridas dos últimos 14 dias. Eles podem reagir a essas corridas: você vê quem reagiu, e seus amigos veem só quantas reações a corrida tem. Começa desligado, e você desliga quando quiser.',
      'Quem pode abrir seu perfil vê seu nível, seu XP, seus troféus e suas medalhas, mas não as corridas nem as datas. São seus amigos e quem você deixa encontrar você em Editar perfil.',
      'Quem é da Elite aparece com a moldura dourada na foto.',
      'Quem entra pelo seu link ou QR code de convite vira seu amigo na hora e passa a ver seus totais. Você pode trocar o link em Amigos, e o antigo deixa de funcionar.',
      'Quem participa de uma competição em grupo vê o nome, o @, o nível e os totais de quem aceitou participar, mesmo sem ser amigo.',
      'Quem participa da mesma liga vê seu nome, seu @, seu nível, se você é da Elite e suas somas de cada semana: distância, tempo e dias com corrida. Quem foi convidado para a liga vê os nomes de quem já entrou. Qualquer participante pode compartilhar a tabela como imagem.',
      'Um amigo pode competir com seus totais sem avisar você. Dá para desligar isso em Editar perfil.',
      'Sua foto de perfil aparece só para seus amigos, a não ser que você escolha “Todos” em Editar perfil.',
      'Trajetos, lugares, fotos das corridas e anotações nunca aparecem para outras pessoas no app. Os horários, só se você escolher aparecer.',
      'Seu nome, seu @, sua cidade e seu estado aparecem para quem você escolher em Editar perfil.',
      'O que você escreve em “Contar o que achei” vai para quem administra o app, com seu nome e seu @.',
      'Quem administra o app vê as denúncias, quem enviou e a foto de quem foi denunciado, pode remover essa foto, e tem acesso técnico ao banco de dados. Esse acesso serve só para manter o app funcionando e cuidar de abusos.',
    ],
  },
  {
    title: 'Para que usamos',
    lines: [
      'Para sincronizar seus aparelhos, montar as competições e enviar os avisos que você ativou. Não vendemos dados e não mostramos anúncios.',
      'O app é hospedado pela Netlify, que guarda os dados em servidores nos Estados Unidos e registra dados técnicos de acesso, como o endereço IP.',
    ],
  },
  {
    title: 'Como sair ou apagar',
    lines: [
      'Em Editar perfil, você apaga o perfil, os amigos, as competições e as medalhas de competição.',
      'Se você apagar o perfil ou sair no meio da temporada de uma liga, seu nome e sua foto somem na hora. Sua linha continua na tabela só com os números que você já tinha somado, sem dizer de quem era.',
      'Em Ajustes, você apaga tudo o que está na nuvem. Cópias de segurança da hospedagem podem levar mais algum tempo para sumir.',
      'Em Ajustes, você também baixa uma cópia das suas corridas.',
      'O código de sincronização é a chave da sua conta. Não conseguimos recuperar se você perder, e quem tiver o código entra na sua conta. Com a conta Google ligada, você entra sem ele.',
    ],
  },
];

const TERMS: Section[] = [
  {
    title: 'Regras de convivência',
    lines: [
      'Use um nome e uma foto que não ofendam e não finjam ser outra pessoa. Não use foto de quem não autorizou.',
      'Não use pedidos, convites ou nomes de grupo para incomodar alguém.',
      'Registre só corridas que você fez a pé. As rápidas demais para uma pessoa não contam para troféus e medalhas.',
      'Perfis que quebram as regras podem ser suspensos.',
      'Menores de 18 anos precisam da autorização de quem é responsável por eles.',
    ],
  },
  {
    title: 'Elite',
    lines: [
      'Entra na Elite, de graça, quem tem 10 convidados que criaram o perfil pelo link e já somaram pelo menos 1 km cada, com GPS.',
      'Quem apoia o projeto com um Pix a partir de R$ 9,90 e escreve o @ na descrição recebe 3 meses de Elite. A liberação é feita à mão, depois que o Pix chega. Nada é cobrado de novo.',
      'O Pix acontece no seu banco. O Corre Aí não vê nem guarda seus dados bancários; quem administra vê, no extrato, o nome de quem pagou e a mensagem.',
      'Só contam pessoas de verdade. Contas criadas para somar convites podem ser suspensas, e a Elite de quem fez isso, encerrada.',
      'Se um convidado apagar o perfil ou as corridas, ele deixa de contar. Os benefícios da Elite podem mudar.',
      'O plano de treino é uma conta feita com as suas corridas. Ele não substitui um profissional de educação física nem um médico.',
    ],
  },
  {
    title: 'Limites do app',
    lines: [
      'Distância, ritmo e previsões são estimativas. O GPS pode errar.',
      'O app não dá orientação médica. Procure um profissional de saúde antes de começar a treinar, e pare se passar mal.',
      'Preste atenção ao trânsito e ao caminho. Não olhe para a tela enquanto corre.',
      'O app é gratuito e pode mudar, falhar ou sair do ar. Baixe um backup de vez em quando.',
    ],
  },
];

export default function Privacy() {
  return (
    <Screen title="Privacidade e termos">
      <View>
        <T variant="title" accessibilityRole="header">Privacidade e termos de uso</T>
        <T variant="soft">Atualizado em 29 de dezembro de 2026</T>
      </View>
      {[...PRIVACY, ...TERMS].map((s) => (
        <View key={s.title} style={{ gap: 8 }}>
          <T variant="heading" accessibilityRole="header">{s.title}</T>
          {s.lines.map((line) => <T key={line}>{line}</T>)}
        </View>
      ))}
    </Screen>
  );
}
