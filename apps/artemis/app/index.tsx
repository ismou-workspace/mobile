import { Redirect } from 'expo-router';

/** The way in: a new conversation. */
export default function Index() {
  return <Redirect href="/new" />;
}
