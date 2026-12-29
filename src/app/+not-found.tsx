import { Redirect } from 'expo-router';

/** Endereços que não existem mais, como o de digitar corridas, levam ao Início. */
export default function NotFound() {
  return <Redirect href="/" />;
}
