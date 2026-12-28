import { useEntityTypes } from '@ismou-workspace/app-client';
import type { ArtemisUIMessage } from '@ismou-workspace/artemis-contracts';
import { entityTypeMessages } from '@ismou-workspace/contracts';
import { Row, Sheet } from '@ismou-workspace/mobile-ui';
import { useLocale } from '@ismou-workspace/translations/react';
import { useClientMessages, useMessages } from '@/translations';
import { stepsOf } from './steps';

/** What she did to answer, step by step. */
export function StepsSheet({
  message,
  onClose,
}: {
  message: ArtemisUIMessage | null;
  onClose: () => void;
}) {
  const t = useMessages().message;
  const client = useClientMessages();
  const locale = useLocale();
  const types = useEntityTypes();
  const plural = (typeId: string) => {
    const type = types?.get(typeId);
    return type
      ? entityTypeMessages(type, locale).plural.toLocaleLowerCase(locale)
      : client.steps.entities;
  };
  const steps = message ? stepsOf(message, client.steps, plural, client.activity.thinking) : [];
  return (
    <Sheet visible={message !== null} onClose={onClose} title={t.steps} height={0.6}>
      {steps.map((step) => (
        <Row
          key={step.key}
          title={step.title}
          detail={
            [
              step.seconds === null ? t.inProgress : step.seconds && `${step.seconds.toFixed(1)} s`,
              step.code,
            ]
              .filter(Boolean)
              .join(' · ') || undefined
          }
        />
      ))}
    </Sheet>
  );
}
