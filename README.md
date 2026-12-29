# TACOSFRANCESESODIADOS

Quién se come más tacos franceses: CENT, S3, FERGS, HUGO o ENRIQUE. Cada uno solo puede subir su número, y solo con foto.

## Ponerla en marcha (una vez)

1. En https://console.firebase.google.com crea un proyecto. Vale el plan gratuito (Spark).
2. **Authentication** > Método de acceso > activa **Correo electrónico/contraseña** (la app lo usa por dentro para los PIN).
3. **Firestore Database** > Crear base de datos (modo producción).
4. En Firestore crea la colección `secret`, documento `invite`, campo `code` (string) con el código del grupo.
5. Configuración del proyecto > Tus apps > Web: copia `firebaseConfig` en `docs/firebase-config.js` (`export default { ... };`).
6. Firestore > Reglas: pega `firestore.rules` y publica.
7. En GitHub, Settings > Pages: publica esta rama, carpeta `/docs`. Cada push actualiza la web. (Alternativa: `npx firebase-tools deploy`.)

La primera vez, cada uno toca su nombre, inventa un PIN de 6 números y pone el código del grupo.

Si alguien olvida su PIN o coge el perfil equivocado: mira el `uid` en `profiles/<NOMBRE>`, borra ese documento y `claims/<uid>`, y que lo cree de nuevo. Sus tacos no se pierden. Un taco falso se borra en `tacos` y `photos` (mismo id).

## Cómo está hecha

- `firestore.rules`: lo que impide sumar a otro, borrar o subir sin foto.
- `docs/store.js`: datos. Sin configuración de Firebase funciona en modo prueba, solo en ese móvil.
- `docs/app.js`: pantallas (Inicio, Ranking, Mis datos) y carta (`MENU`).
- `tools/fuente.py`: genera la letra de grafiti (`docs/fonts/odiados*.woff2`).
- `docs/season.js`: nombre y fechas de la temporada que cuenta.
- `docs/vendor/firebase.js`: SDK de Firebase empaquetado. Fuentes Chango y Rubik (SIL OFL).
- Las fotos se comprimen y se guardan en Firestore, porque Firebase Storage pide el plan de pago.

Probar en local: `cd docs && python3 -m http.server`.
