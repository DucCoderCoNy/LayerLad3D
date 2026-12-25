import Hero from '../components/home/Hero.jsx'
import FeaturedProducts, { Categories } from '../components/home/FeaturedProducts.jsx'
import { ContactCta, LatestPosts, Reviews } from '../components/home/Extras.jsx'
import Process from '../components/home/Process.jsx'
import { useTitle } from '../lib/seo.js'
import Reveal from '../components/Reveal.jsx'
import PromoDeals from '../components/home/PromoDeals.jsx'
import FlashSale from '../components/home/FlashSale.jsx'

export default function Home() {
  useTitle()
  return (
    <>
      <Hero />
      <PromoDeals />
      <FlashSale />
      <Process />
      <Reveal><Categories /></Reveal>
      <Reveal><FeaturedProducts /></Reveal>
      <Reveal><Reviews /></Reveal>
      <Reveal><LatestPosts /></Reveal>
      <Reveal><ContactCta /></Reveal>
    </>
  )
}
