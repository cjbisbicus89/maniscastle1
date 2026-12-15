import * as React from 'react';
import {
  Body,
  Container,
  Head,
  Heading,
  Hr,
  Html,
  Img,
  Link,
  Preview,
  Section,
  Text,
} from '@react-email/components';
import { Tailwind } from '@react-email/tailwind';

interface OrderNotificationEmailProps {
  orderId: string;
  customerName: string;
  status: string;
  itemsCount: number;
  totalAmount: number;
}

export const OrderNotificationEmail = ({
  orderId = 'ORD-001',
  customerName = 'Cliente Prueba',
  status = 'Alistado',
  itemsCount = 3,
  totalAmount = 150000,
}: OrderNotificationEmailProps) => {
  const previewText = `Tu orden ${orderId} ha sido actualizada a: ${status}`;

  return (
    <Html>
      <Head />
      <Preview>{previewText}</Preview>
      <Tailwind>
        <Body className="bg-gray-100 font-sans">
          <Container className="mx-auto my-10 bg-white p-8 rounded-lg shadow-lg border border-gray-200">
            <Heading className="text-2xl font-bold text-center text-gray-800 mb-6">
              🥜 ERP Frutos Secos
            </Heading>
            
            <Section className="bg-amber-50 rounded p-6 mb-6 border border-amber-200">
              <Text className="text-lg font-semibold text-gray-800 m-0 mb-2">
                ¡Hola {customerName}!
              </Text>
              <Text className="text-gray-600 m-0">
                El estado de tu orden <strong>{orderId}</strong> ha sido actualizado.
              </Text>
            </Section>

            <Section className="mb-6">
              <Text className="text-sm uppercase tracking-wider text-gray-500 font-semibold mb-2">
                Detalles de la Orden
              </Text>
              <div className="bg-gray-50 rounded p-4 border border-gray-100">
                <Text className="m-0 mb-2 text-gray-700">
                  <strong className="text-gray-900">Estado Actual:</strong>{' '}
                  <span className="inline-block bg-green-100 text-green-800 px-2 py-1 rounded text-xs font-semibold">
                    {status}
                  </span>
                </Text>
                <Text className="m-0 mb-2 text-gray-700">
                  <strong className="text-gray-900">Total de Items:</strong> {itemsCount}
                </Text>
                <Text className="m-0 text-gray-700">
                  <strong className="text-gray-900">Valor Total:</strong> ${new Intl.NumberFormat('es-CO').format(totalAmount)}
                </Text>
              </div>
            </Section>

            <Hr className="border-gray-200 my-6" />

            <Section className="text-center">
              <Link
                href="https://frutossecos.erp/pedidos"
                className="bg-amber-600 text-white font-semibold py-3 px-6 rounded hover:bg-amber-700 transition-colors inline-block"
              >
                Ver Detalle en el Portal
              </Link>
            </Section>

            <Text className="text-center text-xs text-gray-400 mt-8">
              © {new Date().getFullYear()} ERP Frutos Secos. Todos los derechos reservados.
              <br />
              Este es un correo generado automáticamente, por favor no respondas.
            </Text>
          </Container>
        </Body>
      </Tailwind>
    </Html>
  );
};

export default OrderNotificationEmail;
