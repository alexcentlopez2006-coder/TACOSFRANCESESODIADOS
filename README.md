# TACOSFRANCESESODIADOS

Quién se come más tacos franceses: CENT, S3, FERGS, HUGO o ENRIQUE. Cada uno solo puede subir su número, y solo con foto.

## Ponerla en marcha (una vez)

1. En https://console.firebase.google.com crea un proyecto. Vale el plan gratuito (Spark).
2. **Authentication** > Método de acceso > activa **Google**.
3. **Firestore Database** > Crear base de datos (modo producción).
4. En Firestore crea la colección `secret`, documento `invite`, campo `code` (string) con el código del grupo.
5. Configuración del proyecto > Tus apps > Web: copia `firebaseConfig` en `public/firebase-config.js` (`export default { ... };`).
6. `npx firebase-tools login` y `npx firebase-tools deploy --project TU_PROYECTO`.

Si alguien elige mal su perfil, borra en la consola `claims/<su uid>` y `profiles/<NOMBRE>`. Un taco falso se borra en `tacos` y `photos` (mismo id).

## Cómo está hecha

- `firestore.rules`: lo que impide sumar a otro, borrar o subir sin foto.
- `public/store.js`: datos. Sin configuración de Firebase funciona en modo prueba, solo en ese móvil.
- `public/app.js`: pantallas y carta (`MENU`).
- `public/vendor/firebase.js`: SDK de Firebase empaquetado. Fuentes Tilt Neon y Rubik (SIL OFL).
- Las fotos se comprimen y se guardan en Firestore, porque Firebase Storage pide el plan de pago.

Probar en local: `cd public && python3 -m http.server`.
