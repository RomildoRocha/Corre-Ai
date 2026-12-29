// As cores do app são escolhidas antes de tudo.
import './src/lib/start-theme';
// O Android pode abrir o app sem tela, só para entregar o GPS de uma corrida em andamento.
// A gravação precisa estar pronta antes de qualquer tela.
import './src/lib/session';
import 'expo-router/entry';
