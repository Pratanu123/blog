import { useEffect } from "react";
import { GTM_CONTAINER_ID, initGoogleTagManager } from "../../utils/analytics";

/**
 * Loads Google Tag Manager on the public site. Mount inside PublicLayout, never under /admin.
 * Production builds only, so local development does not send data to the live container.
 */
export function GoogleTagManager() {
  useEffect(() => {
    if (import.meta.env.PROD) initGoogleTagManager(GTM_CONTAINER_ID);
  }, []);

  return null;
}
