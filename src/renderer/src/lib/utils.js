import { clsx } from 'clsx'
import { twMerge } from 'tailwind-merge'

export function cn(...inputs) {
  return twMerge(clsx(inputs))
}

const CDN = import.meta.env.VITE_CDN_BASE

export function cdnUrl(path) {
  if (!path) return null
  if (path.startsWith('http')) return path
  return `${CDN}/${path}`
}
