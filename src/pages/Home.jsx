import Hero from '../components/home/Hero.jsx'
import FeaturedProducts, { Categories } from '../components/home/FeaturedProducts.jsx'
import { LatestPosts, Reviews } from '../components/home/Extras.jsx'
import Process from '../components/home/Process.jsx'
import { useTitle } from '../lib/seo.js'

export default function Home() {
  useTitle()
  return (
    <>
      <Hero />
      <Categories />
      <FeaturedProducts />
      <Process />
      <Reviews />
      <LatestPosts />
      <div className="pb-4" />
    </>
  )
}
