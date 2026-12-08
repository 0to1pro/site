import { authenticate } from './auth.js';
import { handleApi } from './api.js';
import { handleEmail } from './inbound.js';

export default {
  async fetch(request, env) {
    const user = await authenticate(request, env);
    if (!user) {
      return new Response('Unauthorized. This dashboard is protected by Cloudflare Access.', { status: 401 });
    }
    const url = new URL(request.url);
    if (url.pathname.startsWith('/api/')) return handleApi(request, env, user);
    return env.ASSETS.fetch(request);
  },

  // Mail to roman@0to1.pro, via an Email Routing rule that sends to this Worker.
  async email(message, env) {
    await handleEmail(message, env);
  },
};
