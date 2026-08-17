// OptionsStack.js
import React from 'react';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import OptionsScreen from './OptionsScreen';
import GeneralScreen from './GeneralScreen';
import LanguageScreen from './LanguageScreen';
import ContactScreen from './ContactScreen';
import Subscription from './Subscription';

const Stack = createNativeStackNavigator();

export default function OptionsStack({ onLogout }) {
  return (
    <Stack.Navigator>
      <Stack.Screen name="OptionsHome" options={{ title: 'Options' }}>
        {(props) => <OptionsScreen {...props} onLogout={onLogout} />}
      </Stack.Screen>
      <Stack.Screen name="General" component={GeneralScreen} />
      <Stack.Screen name="Language" component={LanguageScreen} />
      <Stack.Screen name="Subscription" component={Subscription} />
      <Stack.Screen name="Contact" component={ContactScreen} />
    </Stack.Navigator>
  );
}
