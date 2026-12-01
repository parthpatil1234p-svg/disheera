import { proxyToBackend } from '../../lib/cfProxy.js';

export function onRequest(context) {
  return proxyToBackend(context);
}
