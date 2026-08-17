// KitchenTabs.js
import React from 'react';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { MaterialCommunityIcons } from '@expo/vector-icons';

import HomeScreen from './HomeScreen';
import MenuScreen from './MenuScreen';
import KitchenScreen from './KitchenScreen';
import OptionsStack from './OptionsStack';

const Tab = createBottomTabNavigator();

export default function KitchenTabs({ user, onLogout }) {
  return (
    <Tab.Navigator
      screenOptions={({ route }) => ({
        tabBarIcon: ({ color, size }) => {
          let iconName;
          if (route.name === 'Home') iconName = 'home';
          else if (route.name === 'Menu') iconName = 'silverware-fork-knife';
          else if (route.name === 'Kitchen') iconName = 'stove';
          else if (route.name === 'Options') iconName = 'cog';
          return (
            <MaterialCommunityIcons name={iconName} size={size} color={color} />
          );
        },
        tabBarActiveTintColor: '#e91e63',
        tabBarInactiveTintColor: 'gray',
      })}>
      <Tab.Screen name="Home" component={HomeScreen} />
      <Tab.Screen name="Menu">{() => <MenuScreen user={user} />}</Tab.Screen>
      <Tab.Screen name="Kitchen">
        {() => <KitchenScreen user={user} />}
      </Tab.Screen>
      <Tab.Screen name="Options" options={{ headerShown: false }}>
        {() => <OptionsStack onLogout={onLogout} />}
      </Tab.Screen>
    </Tab.Navigator>
  );
}
