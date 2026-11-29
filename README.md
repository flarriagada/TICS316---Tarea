# Onda · Checkout Pro en Chile

Actividad universitaria para comprar un par de audífonos inalámbricos por **$15.000 CLP** en el entorno de prueba de Mercado Pago. FastAPI sirve el frontend de React compilado con Vite y atiende la API en el puerto 8000.

## Instalar y compilar

Desde la raíz del proyecto, usa PowerShell con Python 3.13 y Node.js 22.12 o posterior.

```powershell
py -3.13 -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r requirements.txt
npm.cmd --prefix frontend ci
npm.cmd --prefix frontend run build
Copy-Item .env.example .env
```

Copia la plantilla solo la primera vez. Si editas el frontend, vuelve a ejecutar el comando de compilación.

## Configurar el checkout

1. En Mercado Pago Developers, selecciona una aplicación de Checkout Pro de **Chile**, cambia al entorno **Prueba** y copia el **Access Token** del vendedor en `MP_TEST_ACCESS_TOKEN` dentro de `.env`. El token de prueba de Checkout Pro puede comenzar con `APP_USR-`. En ese caso, el backend consulta la cuenta y exige la etiqueta `test_user` antes de crear la preferencia. [Cuentas de prueba de Mercado Pago](https://www.mercadopago.cl/developers/es/docs/checkout-pro-preferences/test-accounts)
2. Abre un túnel HTTPS hacia `127.0.0.1:8000`. Si usas Cloudflare en Windows, instala la herramienta con `winget install --id Cloudflare.cloudflared -e`. En una nueva terminal, ejecuta el siguiente comando y déjalo en ejecución. [Guía de túneles temporales](https://developers.cloudflare.com/tunnel/get-started/quick-tunnels/)

   ```powershell
   cloudflared tunnel --url http://127.0.0.1:8000
   ```

3. Copia el origen HTTPS que imprime el túnel en `PUBLIC_BASE_URL` dentro de `.env`. Usa solo el esquema y el dominio. FastAPI añade las tres rutas de retorno. Si cambia el dominio del túnel, actualiza la variable, reinicia FastAPI e inicia una compra nueva. [Configuración de las URLs de retorno](https://www.mercadopago.cl/developers/es/docs/checkout-pro-preferences/configure-back-urls)
4. En otra terminal, desde la raíz, inicia la aplicación.

   ```powershell
   .\.venv\Scripts\python.exe -m uvicorn backend.main:app --host 127.0.0.1 --port 8000
   ```

Abre `http://127.0.0.1:8000` para revisar la ficha local. Abre la URL HTTPS del túnel para probar la compra completa.

## Probar una compra

Abre la URL pública en una ventana privada. Pulsa **Comprar**, ingresa con una cuenta **comprador de prueba de Chile** distinta del vendedor y utiliza una tarjeta de prueba chilena del listado oficial. Repite la compra usando el titular correspondiente a cada escenario. [Tarjetas, documentos y escenarios de prueba](https://www.mercadopago.cl/developers/es/docs/checkout-pro-preferences/integration-test/test-purchases)

| Titular de prueba | Resultado esperado al volver |
| --- | --- |
| `APRO` | Pago aprobado |
| `OTHE` | Pago rechazado |
| `CONT` | Pago pendiente |

Si el checkout ofrece **Volver al sitio**, púlsalo. La aplicación consulta el pago y muestra su estado y número de operación. Para un pago pendiente, recarga la página para consultar el estado actualizado.

## Cómo funciona

1. **Comprar** envía un `POST /api/preferencias` a FastAPI. El backend fija producto, moneda, importe y cantidad, genera una referencia de compra y llama a `POST https://api.mercadopago.com/checkout/preferences` con el token del entorno. Envía las tres `back_urls` y `auto_return: approved`. React recibe la URL `sandbox_init_point` y redirige el navegador. [API de creación de preferencias](https://www.mercadopago.cl/developers/es/reference/online-payments/checkout-pro-preferences/create-preference/post)
2. Al regresar, React lee `payment_id` (o `collection_id`) y `external_reference`. FastAPI consulta `GET /v1/payments/{id}` y comprueba la referencia, el importe y la moneda. La pantalla muestra el estado que devuelve esa consulta. Cuando faltan datos o la consulta falla, muestra **Pago sin confirmar**. [Endpoints de Checkout Pro mediante Preferences API](https://www.mercadopago.cl/developers/es/reference/online-payments/checkout-pro-preferences/overview)

## Comprobaciones locales

Con FastAPI en ejecución, estos comandos comprueban la portada y cargan la página de retorno en el mismo puerto.

```powershell
(Invoke-WebRequest -UseBasicParsing http://127.0.0.1:8000/).StatusCode
(Invoke-WebRequest -UseBasicParsing http://127.0.0.1:8000/resultado/pendiente).StatusCode
```

Antes de configurar el token y el túnel, **Comprar** debe mostrar un error de configuración. Abrir `/resultado/aprobado?status=approved` directamente debe mostrar **Pago sin confirmar**. Para verificar una transacción de extremo a extremo se necesitan el token del vendedor de prueba, el túnel activo y una compra hecha en el checkout de Mercado Pago.
