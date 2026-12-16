import { useAgents } from '@ismou-workspace/artemis-contracts/client';
import { EmptyState, Loading } from '@ismou-workspace/mobile-ui';
import { useLocalSearchParams, useNavigation } from 'expo-router';
import { useLayoutEffect } from 'react';
import { AgentForm } from '@/agents/agent-form';
import { useMessages } from '@/translations';

/** An agent's form: a new one (no `id`), or the agent `id` to change. */
export default function AgentFormScreen() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const t = useMessages();
  const navigation = useNavigation();
  const agents = useAgents();
  const agent = id ? agents.data?.find((entry) => entry.id === id) : undefined;

  useLayoutEffect(() => {
    navigation.setOptions({
      title: id ? t.agents.form.editTitle : t.agents.form.createTitle,
    });
  }, [navigation, id, t]);

  if (id && agents.isPending) return <Loading />;
  if (id && !agent) {
    return <EmptyState title={t.agents.notFound} description={t.agents.notFoundDescription} />;
  }
  return <AgentForm key={id ?? 'new'} agent={agent} />;
}
