import { importPKCS8, importSPKI } from 'jose';
import { getPem, getPublicPem } from './get-pem';

let privateKeyPromise: ReturnType<typeof importPKCS8> | null = null;
let publicKeyPromise: ReturnType<typeof importSPKI> | null = null;

export function getPrivateKey() {
  if (!privateKeyPromise) {
    privateKeyPromise = importPKCS8(getPem().toString(), 'RS256');
  }
  return privateKeyPromise;
}

export function getPublicKey() {
  if (!publicKeyPromise) {
    publicKeyPromise = importSPKI(getPublicPem().toString(), 'RS256');
  }
  return publicKeyPromise;
}

export function clearJoseKeyCache() {
  privateKeyPromise = null;
  publicKeyPromise = null;
}
