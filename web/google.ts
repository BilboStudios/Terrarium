// El botón de Google. Su código solo se descarga cuando alguien abre la ventana para entrar.

const SCRIPT = 'https://accounts.google.com/gsi/client';

interface GoogleIdentity {
  initialize(options: { client_id: string; nonce: string; callback: (answer: { credential: string }) => void }): void;
  renderButton(parent: HTMLElement, options: { theme: string; size: string; text: string; locale: string; width: number }): void;
}

let loading: Promise<GoogleIdentity> | null = null;

function load(): Promise<GoogleIdentity> {
  loading ??= new Promise<GoogleIdentity>((resolve, reject) => {
    const script = document.createElement('script');
    script.src = SCRIPT;
    script.async = true;
    script.onload = () => {
      const identity = (globalThis as { google?: { accounts?: { id?: GoogleIdentity } } }).google?.accounts?.id;
      if (identity) resolve(identity);
      else reject(new Error('Google no ha contestado'));
    };
    script.onerror = () => reject(new Error('No se ha podido cargar el acceso de Google'));
    document.head.append(script);
  }).catch((error: unknown) => {
    loading = null;
    throw error;
  });
  return loading;
}

/** Pone el botón. Google recibe solo la huella del código de un uso, y el servicio comprueba que encajan. */
export async function googleButton(
  parent: HTMLElement,
  clientId: string,
  locale: string,
  done: (idToken: string, nonce: string) => void,
): Promise<void> {
  const identity = await load();
  const nonce = crypto.randomUUID();
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(nonce));
  const hashed = [...new Uint8Array(digest)].map((byte) => byte.toString(16).padStart(2, '0')).join('');
  identity.initialize({ client_id: clientId, nonce: hashed, callback: ({ credential }) => done(credential, nonce) });
  identity.renderButton(parent, { theme: 'outline', size: 'large', text: 'continue_with', locale, width: 260 });
}
