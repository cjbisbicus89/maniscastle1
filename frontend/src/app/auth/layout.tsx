import { Metadata } from 'next';
import { BRANDING } from '@/config/branding.config';

export const metadata: Metadata = {
  title: BRANDING.metadata.loginTitle,
  robots: {
    index: false,
    follow: false
  }
};

export default function AuthLayout({
  children
}: {
  children: React.ReactNode;
}) {
  return children;
}

