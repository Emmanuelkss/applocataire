"use client";

import { unstable_rethrow } from "next/navigation";
import {
  createContext,
  use,
  useId,
  useState,
  useSyncExternalStore,
  useTransition,
  type ComponentProps,
  type ReactNode,
  type SubmitEvent,
} from "react";
import { Icon } from "./icons";
import { Notice, dangerButton, fieldStyle, primaryButton, secondaryButton } from "./ui";

/** Résultat d'une action. `field` désigne le champ à corriger, par son `name`. */
export type ActionState = { error?: string; field?: string; success?: string } | undefined;
type Action = (data: FormData) => Promise<ActionState>;

const NETWORK_ERROR = "La connexion a échoué. Vérifiez votre réseau, puis réessayez.";
const FormContext = createContext<ActionState>(undefined);

/** Faux tant que la page n'a pas fini de charger son JavaScript. */
const useReady = () =>
  useSyncExternalStore(
    () => () => {},
    () => true,
    () => false,
  );

/**
 * Formulaire relié à une Server Action. L'envoi passe par onSubmit, car React
 * vide les champs après un `action`, même quand il faut corriger une erreur.
 * Avant la fin du chargement, le bouton est inactif; `method="post"` garantit en
 * plus qu'un envoi par le navigateur ne mette jamais le mot de passe dans l'URL.
 */
export function Form({
  action,
  submit,
  children,
  resetOnSuccess = false,
  secondary = false,
}: {
  action: Action;
  submit: string;
  children: ReactNode;
  resetOnSuccess?: boolean;
  secondary?: boolean;
}) {
  const [state, setState] = useState<ActionState>();
  const [pending, startTransition] = useTransition();
  const ready = useReady();

  function onSubmit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending) return;
    const form = event.currentTarget;
    const data = new FormData(form);
    startTransition(async () => {
      let result: ActionState;
      try {
        result = await action(data);
      } catch (error) {
        try {
          unstable_rethrow(error);
        } catch (redirection) {
          // La page quittée reste en mémoire : la vider pour la prochaine visite.
          form.reset();
          startTransition(() => setState(undefined));
          throw redirection;
        }
        result = { error: NETWORK_ERROR };
      }
      startTransition(() => setState(result));
      if (result?.success && resetOnSuccess) form.reset();
      if (result?.field) {
        const field = form.elements.namedItem(result.field);
        if (field instanceof HTMLElement) field.focus();
      }
    });
  }

  return (
    <FormContext value={state}>
      <form method="post" noValidate onSubmit={onSubmit} className="flex flex-col gap-4">
        {children}
        <div aria-live="polite" className="empty:hidden">
          {state?.error && !state.field && <Notice tone="alert">{state.error}</Notice>}
          {state?.success && <Notice>{state.success}</Notice>}
        </div>
        <button type="submit" disabled={pending || !ready} className={secondary ? secondaryButton : primaryButton}>
          {pending ? "Un instant…" : submit}
        </button>
      </form>
    </FormContext>
  );
}

type FieldProps = { label: string; hint?: string; name: string };

function useField(name: string, hint?: string) {
  const state = use(FormContext);
  const id = useId();
  const error = state?.field === name ? state.error : undefined;
  const describedBy = [hint && `${id}-aide`, error && `${id}-erreur`].filter(Boolean).join(" ");
  return {
    error,
    id,
    aria: { "aria-invalid": error ? true : undefined, "aria-describedby": describedBy || undefined },
  };
}

function FieldFrame({
  id,
  label,
  hint,
  error,
  children,
}: {
  id: string;
  label: string;
  hint?: string;
  error?: string;
  children: ReactNode;
}) {
  return (
    <div className="flex min-w-0 flex-1 flex-col gap-1.5">
      <label htmlFor={id} className="font-semibold">
        {label}
      </label>
      {hint && (
        <p id={`${id}-aide`} className="text-muted">
          {hint}
        </p>
      )}
      {children}
      {error && (
        <p id={`${id}-erreur`} role="alert" className="flex items-start gap-1.5 font-semibold text-urgent">
          <Icon name="warning" className="mt-0.5 size-5" />
          {error}
        </p>
      )}
    </div>
  );
}

export function Field({ label, hint, name, ...props }: FieldProps & ComponentProps<"input">) {
  const { id, error, aria } = useField(name, hint);
  return (
    <FieldFrame {...{ id, label, hint, error }}>
      <input id={id} name={name} className={`${fieldStyle} file:mr-3 file:font-semibold file:text-primary`} {...aria} {...props} />
    </FieldFrame>
  );
}

export function TextArea({ label, hint, name, ...props }: FieldProps & ComponentProps<"textarea">) {
  const { id, error, aria } = useField(name, hint);
  return (
    <FieldFrame {...{ id, label, hint, error }}>
      <textarea id={id} name={name} className={fieldStyle} {...aria} {...props} />
    </FieldFrame>
  );
}

export function Select({ label, hint, name, ...props }: FieldProps & ComponentProps<"select">) {
  const { id, error, aria } = useField(name, hint);
  return (
    <FieldFrame {...{ id, label, hint, error }}>
      <select id={id} name={name} className={fieldStyle} {...aria} {...props} />
    </FieldFrame>
  );
}

/** Action difficile à annuler : demande une confirmation avant d'agir. */
export function ConfirmButton({
  label,
  question,
  confirm,
  action,
  className = secondaryButton,
}: {
  label: string;
  question: string;
  confirm: string;
  action: () => Promise<ActionState>;
  className?: string;
}) {
  const [asking, setAsking] = useState(false);
  const [error, setError] = useState<string>();
  const [pending, startTransition] = useTransition();

  function run() {
    startTransition(async () => {
      let result: ActionState;
      try {
        result = await action();
      } catch (thrown) {
        unstable_rethrow(thrown);
        result = { error: NETWORK_ERROR };
      }
      startTransition(() => {
        setError(result?.error);
        setAsking(false);
      });
    });
  }

  return (
    <div className="flex flex-col gap-3">
      {asking ? (
        <div role="group" aria-label={question} className="flex flex-col gap-3 rounded-xl border border-line p-4">
          <p className="font-semibold">{question}</p>
          <div className="flex flex-wrap gap-3">
            <button type="button" autoFocus onClick={() => setAsking(false)} className={secondaryButton}>
              Annuler
            </button>
            <button type="button" disabled={pending} onClick={run} className={dangerButton}>
              {pending ? "Un instant…" : confirm}
            </button>
          </div>
        </div>
      ) : (
        <button type="button" onClick={() => setAsking(true)} className={className}>
          {label}
        </button>
      )}
      <div aria-live="polite" className="empty:hidden">
        {error && <Notice tone="alert">{error}</Notice>}
      </div>
    </div>
  );
}
