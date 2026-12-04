// Integrations > Square, mounted at `${routes.admin}/integrations/square`
// (payload.config.ts `admin.components.views.squareIntegration`). The view
// renders only the client panel; it reads nothing on the server, so no
// environment value or token can reach the page.
import { SquareIntegrationPanel } from './SquareIntegrationPanel.tsx';

export function SquareIntegrationView() {
  return <SquareIntegrationPanel />;
}
