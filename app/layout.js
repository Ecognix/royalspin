import { Inter } from 'next/font/google'
import './globals.css'

const inter = Inter({ subsets: ['latin'], variable: '--font-inter', display: 'swap' })

export const metadata = { title: 'SpinMaster 123', description: 'SpinMaster 123 — Premier Slots & Online Gaming' }
export const viewport = { width: 'device-width', initialScale: 1, minimumScale: 1, maximumScale: 1, userScalable: false, viewportFit: 'cover' }

const PRELOAD_LOGOS = [
  '/games/logos/fortune-gems-logo.svg',
  '/games/logos/super-ace-logo.svg',
  '/games/logos/fruit-mania-logo.svg',
  '/games/logos/strike-777-logo.svg',
  '/games/logos/money-coming-logo.svg',
  '/games/logos/crash-logo.svg',
  '/games/logos/dice-logo.svg',
  '/games/logos/mines-logo.svg',
  '/games/logos/limbo-logo.svg',
  '/games/logos/keno-logo.svg',
  '/games/logos/flip-logo.svg',
  '/games/logos/color-logo.svg'
]

export default function RootLayout({ children }) {
  return (
    <html lang="en" className={inter.variable}>
      <head>
        {PRELOAD_LOGOS.map(href => (
          <link key={href} rel="preload" as="image" href={href} />
        ))}
      </head>
      <body>{children}</body>
    </html>
  )
}
