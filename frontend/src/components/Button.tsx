import type { ButtonHTMLAttributes, ReactNode } from 'react'
import {
  buttonStyles,
  type ButtonSize,
  type ButtonVariant,
} from './buttonStyles'

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  children: ReactNode
  variant?: ButtonVariant
  size?: ButtonSize
}

export function Button({
  children,
  variant = 'primary',
  size,
  className = '',
  ...props
}: ButtonProps) {
  return (
    <button
      className={`${buttonStyles(variant, size)} ${className}`}
      {...props}
    >
      {children}
    </button>
  )
}
