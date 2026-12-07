import { useCallback, useMemo, useState } from 'react';
import type { ApiProblem } from '../api';
import {
  fieldMessagesOf,
  messageOf,
  type FieldMessages,
  type FormField,
  type PasswordPolicy,
} from '../auth/problem-messages';
import { t, type MessageKey } from '../i18n';

export interface FormProblems {
  readonly message: string | undefined;
  readonly fields: Readonly<Partial<Record<FormField, string>>>;
  readonly show: (problem: ApiProblem) => void;
  readonly showFields: (fields: FieldMessages) => void;
  readonly clear: () => void;
}

interface ProblemKeys {
  readonly message: MessageKey | undefined;
  readonly fields: FieldMessages;
}

const NO_PROBLEMS: ProblemKeys = { message: undefined, fields: {} };

export function useFormProblems(policy: PasswordPolicy = 'current'): FormProblems {
  const [keys, setKeys] = useState<ProblemKeys>(NO_PROBLEMS);

  const show = useCallback(
    (problem: ApiProblem) => {
      setKeys({ message: messageOf(problem), fields: fieldMessagesOf(problem, policy) });
    },
    [policy],
  );
  const showFields = useCallback((fields: FieldMessages) => {
    setKeys({ message: undefined, fields });
  }, []);
  const clear = useCallback(() => {
    setKeys(NO_PROBLEMS);
  }, []);

  return useMemo(
    () => ({
      message: keys.message === undefined ? undefined : t(keys.message),
      fields: Object.fromEntries(
        Object.entries(keys.fields).map(([field, key]) => [field, t(key)]),
      ),
      show,
      showFields,
      clear,
    }),
    [keys, show, showFields, clear],
  );
}
