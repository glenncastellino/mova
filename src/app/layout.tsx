import type {Metadata} from 'next';
import 'maplibre-gl/dist/maplibre-gl.css';
import './globals.css';
import './mova-ux.css';
export const metadata:Metadata={title:'Mova — Your new city, figured out',description:'Household-aware relocation planning with real locations, rentals, map-based essentials, arrival scenarios and AI guidance.',other:{'mova-build':'0.14.8'}};
export default function RootLayout({children}:{children:React.ReactNode}){return <html lang="en"><body>{children}</body></html>}
