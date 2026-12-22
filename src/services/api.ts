// Camada de serviços da AURA.
// Troque API_URL pelo endereço do backend próprio quando ele estiver no ar.
// Nenhuma senha é guardada no aplicativo: o login e o 2FA são validados no servidor.
export const API_URL = 'https://api.aura.example.com';

export type Role = 'reader' | 'author' | 'admin';

export async function login(email: string, password: string, totpCode?: string) {
  const response = await fetch(`${API_URL}/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password, totpCode }),
  });
  if (!response.ok) throw new Error('Não foi possível entrar. Confira e-mail, senha e código.');
  return response.json();
}

export async function askAura(message: string) {
  const response = await fetch(`${API_URL}/aura/chat`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ message }),
  });
  if (!response.ok) throw new Error('A Aura não respondeu agora.');
  return response.json();
}
