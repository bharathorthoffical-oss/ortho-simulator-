import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'Orthodontic Biomechanics Simulator',
  description: 'Professional 3D simulation of orthodontic tooth movement',
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body className="antialiased bg-slate-950">{children}</body>
    </html>
  );
}
