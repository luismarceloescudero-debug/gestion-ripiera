import { BarlowCondensed_700Bold, BarlowCondensed_800ExtraBold } from '@expo-google-fonts/barlow-condensed';
import { Barlow_500Medium, Barlow_700Bold } from '@expo-google-fonts/barlow';
import { useFonts } from 'expo-font';
import { DefaultTheme, ThemeProvider } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';

import { AnimatedSplashOverlay } from '@/components/animated-icon';
import AppTabs from '@/components/app-tabs';
import { PaletaProvider } from '@/components/paleta';
import { Puerta } from '@/components/puerta';
import { TemaProvider } from '@/hooks/tema';

SplashScreen.preventAutoHideAsync();

export default function RootLayout() {
  // Si una fuente no carga, la app sigue con la del sistema en vez de quedar en blanco.
  const [cargadas, error] = useFonts({ BarlowCondensed_700Bold, BarlowCondensed_800ExtraBold, Barlow_500Medium, Barlow_700Bold });
  if (!cargadas && !error) return null;
  return (
    <TemaProvider>
      <ThemeProvider value={DefaultTheme}>
        <AnimatedSplashOverlay />
        <PaletaProvider>
          <Puerta>
            <AppTabs />
          </Puerta>
        </PaletaProvider>
      </ThemeProvider>
    </TemaProvider>
  );
}
