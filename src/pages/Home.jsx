import Hero from '../components/home/Hero.jsx'
import FeaturedProducts, { Categories } from '../components/home/FeaturedProducts.jsx'
import { ContactCta, LatestPosts, Reviews } from '../components/home/Extras.jsx'
import Process from '../components/home/Process.jsx'
import { useTitle } from '../lib/seo.js'

export default function Home() {
  useTitle()
  return (
    <>
      <Hero />
      <Process />
      <Categories />
      <FeaturedProducts />
      <Reviews />
      <LatestPosts />
      <ContactCta />
      <div className="pb-4" />
    </>
  )
}
