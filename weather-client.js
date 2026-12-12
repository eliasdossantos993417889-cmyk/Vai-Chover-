import { Platform } from 'react-native';
import * as Integrity from '@expo/app-integrity';
import * as Crypto from 'expo-crypto';

const PROJECT_NUMBER = '145847777476';
const WEATHER_ENDPOINT = 'https://vai-chover-api.epslabs.workers.dev/api/weather';
let preparation = null;

function prepare() {
  if (!preparation) {
    preparation = Integrity.prepareIntegrityTokenProviderAsync(PROJECT_NUMBER).catch(error => {
      preparation = null;
      throw error;
    });
  }
  return preparation;
}

async function requestToken(hash) {
  await prepare();
  try {
    return await Integrity.requestIntegrityCheckAsync(hash);
  } catch (error) {
    if (error?.code !== 'ERR_APP_INTEGRITY_PROVIDER_INVALID') throw error;
    preparation = null;
    await prepare();
    return Integrity.requestIntegrityCheckAsync(hash);
  }
}

export async function fetchProtectedWeather(city, state) {
  if (Platform.OS !== 'android') throw new Error('Consulta protegida disponível apenas no Android.');
  if (typeof city !== 'string' || typeof state !== 'string') throw new Error('Cidade inválida.');
  const cidade = city.trim();
  const uf = state.trim().toUpperCase();
  if (!cidade || !/^[A-Z]{2}$/.test(uf)) throw new Error('Cidade ou estado inválido.');
  const payload = JSON.stringify(['vai-chover:weather:v1', cidade, uf]);
  const base64 = await Crypto.digestStringAsync(Crypto.CryptoDigestAlgorithm.SHA256, payload, {encoding: Crypto.CryptoEncoding.BASE64});
  const hash = base64.replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  const integrityToken = await requestToken(hash);
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 30000);
  try {
    const response = await fetch(WEATHER_ENDPOINT, {
      method: 'POST',
      headers: {'Content-Type': 'application/json'},
      body: JSON.stringify({cidade, uf, integrityToken}),
      signal: controller.signal
    });
    if (!response.ok) {
      const messages = {403:'Não foi possível confirmar a integridade do aplicativo.',429:'Limite temporário de consultas atingido.',409:'Consulta em andamento.'};
      throw new Error(messages[response.status] || 'Previsão temporariamente indisponível.');
    }
    const result = await response.json();
    if (!Array.isArray(result.horas)) throw new Error('Resposta meteorológica inválida.');
    return result;
  } finally {
    clearTimeout(timeout);
  }
}
