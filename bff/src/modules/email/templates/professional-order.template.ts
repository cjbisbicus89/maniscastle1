export const buildProfessionalOrderEmail = (data: {
  orderId: string;
  customerName: string;
  status: string;
  itemsCount: number;
  totalAmount: number;
  items?: any[];
  shippingAddress?: string;
  deliveryDate?: string;
}, logoBase64: string = '') => {
  // Colores Extraídos del Logo Real
  const brandPrimaryColor = '#8A5A19'; // Café/Dorado principal
  const brandSecondaryColor = '#E69C24'; // Ámbar/Naranja del logo
  const brandDarkColor = '#3B2313'; // Tono muy oscuro para textos importantes

  // Determinar color de estado basado en colores de marca
  const isPositiveStatus = ['Entregado', 'Recibido', 'Completado', 'Confirmado'].includes(data.status);
  const statusColor = isPositiveStatus ? '#166534' : brandSecondaryColor;
  const statusBgColor = isPositiveStatus ? '#f0fdf4' : '#fffbeb';

  // Logo embebido como base64
  const logoTag = logoBase64
    ? `<img src="${logoBase64}" alt="ERP Frutos Secos" height="70" style="display: block; margin: 0 auto 15px auto; max-height: 70px;" />`
    : `<p style="font-size: 28px; margin: 0 0 10px; text-align: center;">🥜</p>`;

  // Generar filas de items si existen
  const itemsHtml = data.items && data.items.length > 0
    ? data.items.map(item => `
      <tr>
        <td style="padding: 12px 0; border-bottom: 1px solid #f3f4f6;">
          <p style="margin: 0; color: ${brandDarkColor}; font-size: 14px; font-weight: 600;">${item.item_name || item.item_code}</p>
          <p style="margin: 2px 0 0; color: #6b7280; font-size: 12px;">Cod: ${item.item_code}</p>
        </td>
        <td align="right" style="padding: 12px 0; border-bottom: 1px solid #f3f4f6;">
          <p style="margin: 0; color: ${brandDarkColor}; font-size: 14px;">${item.qty} ${item.uom || 'und'}</p>
        </td>
      </tr>
    `).join('')
    : `<tr><td colspan="2" style="padding: 15px 0; text-align: center; color: #9ca3af; font-style: italic;">No hay detalles de productos</td></tr>`;

  // Sección de dirección si existe
  const addressHtml = data.shippingAddress
    ? `
    <div style="margin-top: 30px; padding: 20px; border: 1px solid #e5e7eb; border-radius: 8px;">
      <p style="margin: 0 0 8px; color: ${brandPrimaryColor}; font-size: 14px; font-weight: 700; text-transform: uppercase;">Dirección de Entrega / Recogida</p>
      <p style="margin: 0; color: #4b5563; font-size: 14px; line-height: 20px;">${data.shippingAddress}</p>
    </div>
    `
    : '';

  return `
  <!DOCTYPE html>
  <html lang="es">
  <head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Notificación de Orden</title>
  </head>
  <body style="margin: 0; padding: 0; background-color: #f3f4f6; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; -webkit-font-smoothing: antialiased;">
    <table width="100%" border="0" cellpadding="0" cellspacing="0" style="background-color: #f3f4f6; padding: 40px 10px;">
      <tr>
        <td align="center">
          <table width="100%" max-width="600" border="0" cellpadding="0" cellspacing="0" style="max-width: 600px; background-color: #ffffff; border-radius: 8px; overflow: hidden; box-shadow: 0 4px 6px rgba(0,0,0,0.05);">
            <tr>
              <td style="height: 6px; background-color: ${brandSecondaryColor};"></td>
            </tr>
            <tr>
              <td align="center" style="padding: 35px 40px 20px; background-color: #ffffff; border-bottom: 1px solid #f3f4f6;">
                ${logoTag}
                <h1 style="margin: 0; color: ${brandPrimaryColor}; font-size: 22px; font-weight: 700; letter-spacing: -0.5px;">Notificación de Pedido</h1>
              </td>
            </tr>
            <tr>
              <td style="padding: 40px;">
                <p style="margin: 0 0 20px; color: ${brandDarkColor}; font-size: 16px; line-height: 24px;">
                  ¡Hola <strong>${data.customerName}</strong>!
                </p>
                <p style="margin: 0 0 30px; color: #4b5563; font-size: 16px; line-height: 24px;">
                  Te escribimos para informarte que hay novedades con tu pedido <strong>${data.orderId}</strong>.
                </p>

                <div style="background-color: ${statusBgColor}; border-left: 4px solid ${statusColor}; padding: 20px; border-radius: 0 8px 8px 0; margin-bottom: 35px;">
                  <p style="margin: 0 0 5px; color: #6b7280; font-size: 13px; text-transform: uppercase; font-weight: 600; letter-spacing: 1px;">Estado Actual del Pedido</p>
                  <p style="margin: 0; color: ${statusColor}; font-size: 22px; font-weight: 700;">${data.status}</p>
                </div>

                <!-- Detalle de Productos -->
                <p style="margin: 0 0 15px; color: ${brandPrimaryColor}; font-size: 16px; font-weight: 700; text-transform: uppercase; border-bottom: 2px solid #f3f4f6; padding-bottom: 8px;">Productos en la Orden</p>
                <table width="100%" border="0" cellpadding="0" cellspacing="0" style="margin-bottom: 20px; border-collapse: collapse;">
                  ${itemsHtml}
                </table>

                <table width="100%" border="0" cellpadding="0" cellspacing="0" style="margin-bottom: 30px; border-collapse: collapse; background-color: #f9fafb; border-radius: 8px;">
                  <tr>
                    <td style="padding: 15px 20px; border-bottom: 1px solid #ffffff;">
                      <p style="margin: 0; color: #6b7280; font-size: 14px;">Total Items</p>
                    </td>
                    <td align="right" style="padding: 15px 20px; border-bottom: 1px solid #ffffff;">
                      <p style="margin: 0; color: ${brandDarkColor}; font-size: 14px; font-weight: 600;">${data.itemsCount} unidades</p>
                    </td>
                  </tr>
                  <tr>
                    <td style="padding: 15px 20px;">
                      <p style="margin: 0; color: ${brandDarkColor}; font-size: 16px; font-weight: 700;">VALOR TOTAL</p>
                    </td>
                    <td align="right" style="padding: 15px 20px;">
                      <p style="margin: 0; color: ${brandPrimaryColor}; font-size: 20px; font-weight: 800;">$${new Intl.NumberFormat('es-CO').format(data.totalAmount)}</p>
                    </td>
                  </tr>
                </table>

                ${addressHtml}

                <table width="100%" border="0" cellpadding="0" cellspacing="0" style="margin-top: 40px;">
                  <tr>
                    <td align="center">
                      <a href="https://frutossecos.erp/pedidos" style="display: inline-block; padding: 14px 32px; background-color: ${brandPrimaryColor}; color: #ffffff; text-decoration: none; font-size: 16px; font-weight: 600; border-radius: 6px; text-align: center; font-family: sans-serif;">
                        Ver Seguimiento en el Portal
                      </a>
                    </td>
                  </tr>
                </table>

              </td>
            </tr>
            <tr>
              <td align="center" style="padding: 30px 40px; background-color: #f9fafb; border-top: 1px solid #f3f4f6;">
                <p style="margin: 0 0 10px; color: #9ca3af; font-size: 13px;">
                  © ${new Date().getFullYear()} ERP Frutos Secos. Todos los derechos reservados.
                </p>
                <p style="margin: 0; color: #9ca3af; font-size: 12px; line-height: 18px;">
                  Este es un correo electrónico generado automáticamente por el sistema.<br>Por favor no respondas a esta dirección.
                </p>
              </td>
            </tr>
          </table>
        </td>
      </tr>
    </table>
  </body>
  </html>
  `;
};

