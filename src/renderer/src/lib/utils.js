import { clsx } from 'clsx'
import { twMerge } from 'tailwind-merge'

export function cn(...inputs) {
  return twMerge(clsx(inputs))
}

const CDN = 'https://CDN_DOMAIN/data'

export function cdnUrl(path) {
  if (!path) return null
  if (path.startsWith('http')) return path
  return `${CDN}/${path}`
}
