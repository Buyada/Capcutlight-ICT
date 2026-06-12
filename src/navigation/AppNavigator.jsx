// ============================================================
//  NAVIGATEUR PRINCIPAL
//  Définit toutes les écrans et la navigation entre eux.
//  On utilise @react-navigation/native-stack (plus performant).
// ============================================================

import React from 'react';
import { NavigationContainer } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { COLORS } from '../theme';

import HomeScreen from '../screens/HomeScreen';
import EditorScreen from '../screens/EditorScreen';
import TrimScreen from '../screens/TrimScreen';
import SaveScreen from '../screens/SaveScreen';
import GalleryScreen from '../screens/GalleryScreen';

const Stack = createNativeStackNavigator();

const AppNavigator = () => {
  return (
    <NavigationContainer>
      <Stack.Navigator
        initialRouteName="Home"
        screenOptions={{
          headerStyle: { backgroundColor: COLORS.bg },
          headerTintColor: COLORS.textPrimary,
          headerTitleStyle: { fontWeight: '700', fontSize: 18 },
          headerShadowVisible: false,
          contentStyle: { backgroundColor: COLORS.bg },
          animation: 'slide_from_right',
        }}>
        <Stack.Screen
          name="Home"
          component={HomeScreen}
          options={{ headerShown: false }}
        />
        <Stack.Screen
          name="Trim"
          component={TrimScreen}
          options={{ title: 'Découper la vidéo' }}
        />
        <Stack.Screen
          name="Editor"
          component={EditorScreen}
          options={{ title: 'Éditer' }}
        />
        <Stack.Screen
          name="Save"
          component={SaveScreen}
          options={{ title: 'Sauvegarder' }}
        />
        <Stack.Screen
          name="Gallery"
          component={GalleryScreen}
          options={{ title: 'Ma Galerie' }}
        />
      </Stack.Navigator>
    </NavigationContainer>
  );
};

export default AppNavigator;
