import { useEffect } from 'react'
import { HomeBanner } from '../components/HomeBanner'
import { CategoryGrid } from '../components/CategoryGrid'

export function HomePage() {
  useEffect(() => {
    document.title = 'Shop'
  }, [])

  return (
    <div className="space-y-12">
      <HomeBanner />
      <CategoryGrid />
    </div>
  )
}
