# Explicación Técnica
## 1. Descripción y objetivo

Onda es una aplicación web que simula la compra de audífonos inalámbricos por un valor de **$15.000 CLP**. Su objetivo es demostrar la integración entre una aplicación web y un servicio externo de pagos mediante una API, desde el inicio de la compra hasta la consulta y presentación del resultado de la transacción.

La demostración adjunta tiene una duración aproximada de 1 minuto y 11 segundos. Este documento complementa el video con la explicación técnica del funcionamiento de la aplicación.

## 2. Tecnologías y arquitectura

| Tecnología | Función |
| --- | --- |
| React | Interfaz del producto, botón de compra y pantalla de resultado. |
| Vite | Desarrollo y compilación del frontend. |
| Python + FastAPI | Backend encargado de la comunicación con Mercado Pago y de servir el frontend compilado. |
| Mercado Pago Checkout Pro | Generación de preferencias y procesamiento de pagos en el entorno Sandbox. |
| Cloudflare Tunnel | Exposición temporal de la aplicación mediante una dirección pública HTTPS. |

El frontend y el backend se ejecutan desde un mismo origen. FastAPI sirve la aplicación compilada en el puerto 8000 y Cloudflare redirige las solicitudes recibidas en la URL pública hacia ese servidor local.

```mermaid
sequenceDiagram
    actor U as Usuario
    participant F as Frontend (React)
    participant B as Backend (FastAPI)
    participant MP as Mercado Pago (Sandbox)
    U->>F: Presiona Comprar
    F->>B: Solicita iniciar la compra
    B->>MP: POST /checkout/preferences
    MP-->>B: Preferencia y URL de checkout
    B-->>F: URL de pago de prueba
    F-->>U: Redirección al checkout
    U->>MP: Realiza el pago simulado
    MP-->>U: Confirma el pago y redirige a Onda
    U->>F: Abre la página de resultado
    F->>B: Solicita consultar el pago
    B->>MP: Consulta la operación
    MP-->>B: Estado del pago
    B-->>F: Resultado de la consulta
    F-->>U: Muestra el resultado
```

## 3. Funcionamiento técnico

### 3.1. Inicio de la compra

El frontend muestra el producto, su descripción, su precio en pesos chilenos y el botón **Comprar**. Cuando el usuario selecciona este botón, React solicita al backend que inicie el proceso de pago.

### 3.2. Creación de la preferencia de pago

El backend utiliza el Access Token de prueba para autenticarse ante la API de Mercado Pago y solicitar la creación de una preferencia mediante `POST /checkout/preferences`.

La preferencia contiene la información de la compra, como el nombre del producto, la cantidad, el precio unitario, la moneda y las URLs de retorno (`back_urls`). Estas últimas permiten regresar a la aplicación según el resultado de la operación.

Mercado Pago devuelve la preferencia y la dirección del checkout de prueba. El backend comunica esa dirección al frontend, que redirige al usuario al sitio de Mercado Pago. De esta forma, la clave privada no necesita estar disponible en el navegador.

### 3.3. Procesamiento en Sandbox

El pago se realiza en la interfaz de Checkout Pro de Mercado Pago. En la demostración se inicia sesión con una cuenta de comprador de prueba de Chile, distinta de la cuenta del vendedor, y se completa la operación con una tarjeta Mastercard de prueba en una cuota de $15.000 CLP.

El servicio externo se encarga de la autenticación del comprador, la selección del medio de pago y el procesamiento de la transacción simulada. La aplicación Onda no solicita ni procesa directamente los datos de la tarjeta.

### 3.4. Retorno y resultado del pago

Una vez acreditado el pago, Mercado Pago redirige automáticamente al usuario a Onda utilizando la URL de retorno pública configurada en la preferencia. En el video se observa el retorno a la ruta `/resultado/aprobado`, acompañada de parámetros de la operación.

La aplicación presenta inicialmente el mensaje **«Consultando pago...»**, mientras verifica la operación. El flujo de consulta está orientado a obtener el estado del pago a través del backend, en lugar de confiar únicamente en la ruta de retorno.

Finalmente, se muestra **«Pago aprobado»**, junto con el número de operación. El botón **Volver al producto** permite regresar a la página inicial e iniciar otra compra.

### 3.5. Uso de Cloudflare Tunnel

Como FastAPI se ejecuta localmente en `http://127.0.0.1:8000`, se utiliza Cloudflare Tunnel para disponer de una dirección pública HTTPS a través de la cual se puede acceder a la aplicación y recibir el retorno desde Mercado Pago.

El túnel es temporal y no constituye un despliegue permanente en producción.

## 4. Evidencia del funcionamiento (video)

| Tiempo aproximado | Acción demostrada |
| --- | --- |
| 00:00–00:10 | Presentación de Onda, del producto y su precio. |
| 00:10–00:16 | Inicio de la compra y redirección a Mercado Pago Sandbox. |
| 00:16–00:45 | Identificación y verificación de la cuenta de comprador de prueba. |
| 00:45–00:55 | Selección de la tarjeta de prueba y confirmación del monto. |
| 00:55–01:01 | Mercado Pago confirma que el pago se acreditó correctamente. |
| 01:01–01:07 | Retorno a Onda, consulta de la operación y visualización de «Pago aprobado». |
| 01:07–01:11 | Regreso a la página del producto. |

**Resultado de la prueba:** compra simulada aprobada por $15.000 CLP, con retorno exitoso a la aplicación y visualización del estado y número de operación. No se efectuaron cobros reales.

El video acredita el escenario de pago aprobado; los escenarios pendiente y rechazado no se demuestran en esta grabación.

## 5. Configuración y ejecución local

El proyecto utiliza un archivo `.env` con las siguientes variables de entorno:

```dotenv
MP_TEST_ACCESS_TOKEN=TU_ACCESS_TOKEN_DE_PRUEBA
PUBLIC_BASE_URL=https://TU-TUNEL.trycloudflare.com
```

Con las dependencias instaladas y el frontend compilado, se inicia el túnel desde PowerShell:

```powershell
cloudflared tunnel --url http://127.0.0.1:8000
```

Se copia la URL HTTPS generada en `PUBLIC_BASE_URL`. Luego, desde la raíz del proyecto, se inicia el servidor en una segunda terminal:

```powershell
.\.venv\Scripts\python.exe -m uvicorn backend.main:app --host 127.0.0.1 --port 8000
```

Ambas terminales deben permanecer en ejecución. Se accede a la URL pública desde una ventana privada y se realiza la compra utilizando una cuenta y tarjeta de prueba. Si se reinicia el túnel y cambia la URL, se debe actualizar el archivo `.env` y reiniciar el backend.

## 6. Seguridad y alcance

- Se utilizan credenciales, cuentas y tarjetas de prueba, no credenciales de producción.
- El Access Token se configura exclusivamente en el backend y no debe incorporarse al código del frontend.
- El archivo `.env` debe mantenerse fuera del repositorio; `.env.example` permite documentar las variables sin revelar credenciales.
- El alcance corresponde a una integración de prueba con un único producto, sin pretender implementar una plataforma de comercio electrónico completa.

## 7. Conclusión

La demostración permite comprobar el flujo completo de una compra simulada: presentación del producto, solicitud de pago, redirección a un servicio externo, procesamiento en Sandbox y retorno a la aplicación con el resultado aprobado. La separación entre frontend y backend permite que la interfaz gestione la experiencia de usuario mientras las operaciones que requieren credenciales privadas se realizan desde el servidor.

## Documentación de referencia

- [Mercado Pago Developers — Checkout Pro, cuentas de prueba](https://www.mercadopago.cl/developers/es/docs/checkout-pro-preferences/test-accounts)
- [Mercado Pago Developers — Pruebas de compra](https://www.mercadopago.cl/developers/es/docs/checkout-pro-preferences/integration-test/test-purchases)
