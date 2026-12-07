import { useRouter } from 'expo-router';
import { SearchView } from '../features/search-view';

export default function Search() {
  const router = useRouter();
  return <SearchView onBack={() => router.back()} />;
}
