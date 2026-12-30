import type { ReactNode } from 'react'
import { Link, type LinkProps } from 'react-router'
import {
  buttonStyles,
  type ButtonSize,
  type ButtonVariant,
} from './buttonStyles'

interface ButtonLinkProps extends LinkProps {
  children: ReactNode
  variant?: ButtonVariant
  size?: ButtonSize
}

export function ButtonLink({
  children,
  to,
  variant = 'primary',
  size,
  className = '',
  ...props
}: ButtonLinkProps) {
  return (
    <Link
      to={to}
      className={`${buttonStyles(variant, size)} ${className}`}
      {...props}
    >
      {children}
    </Link>
  )
}
