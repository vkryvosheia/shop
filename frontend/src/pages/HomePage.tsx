import { useEffect } from 'react'
import { HomeBanner } from '../components/HomeBanner'
import { CategoryGrid } from '../components/CategoryGrid'
import { NewArrivals } from '../components/NewArrivals'

export function HomePage() {
  useEffect(() => {
    document.title = 'Shop'
  }, [])

  return (
    <div className="space-y-12">
      <HomeBanner />
      <CategoryGrid />
      <NewArrivals />
    </div>
  )
}
