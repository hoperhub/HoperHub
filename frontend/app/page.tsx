import PublicPage from './public-site/public-page';

export default function Home() {
  return <PublicPage params={Promise.resolve({ locale: 'vi' })} searchParams={Promise.resolve({})} />;
}
