import AsyncStorage from '@react-native-async-storage/async-storage';
import React, {
    createElement,
    createContext,
    useContext,
    useEffect,
    useMemo,
    useState,
    type ReactNode,
} from 'react';

export type ThemeMode = 'light' | 'dark';

const STORAGE_KEY = 'fp_theme_mode';

const lightTheme = {
    mode: 'light' as const,
    colors: {
        background: '#F6FBFF',
        backgroundAlt: '#EDF6FF',
        surface: 'rgba(255,255,255,0.74)',
        surfaceAlt: 'rgba(249,251,255,0.82)',
        surfaceBlue: 'rgba(238,244,255,0.74)',
        border: 'rgba(219,229,247,0.92)',
        borderStrong: 'rgba(193,214,255,0.96)',
        text: '#12213C',
        textMuted: '#5E7698',
        textSoft: '#8AA0BE',
        primary: '#2E67FF',
        primaryDark: '#1E4FD8',
        primarySoft: 'rgba(234,240,255,0.78)',
        primarySofter: 'rgba(243,247,255,0.82)',
        accent: '#95C2FF',
        success: '#169B74',
        successSoft: 'rgba(234,249,243,0.82)',
        warning: '#C78424',
        warningSoft: 'rgba(255,247,234,0.84)',
        danger: '#D94F62',
        dangerSoft: 'rgba(255,240,243,0.84)',
        shadow: 'rgba(18,33,60,0.10)',
        overlay: 'rgba(18,33,60,0.06)',
        white: '#FFFFFF',
        black: '#020617',
    },
    gradients: {
        hero: ['#FEFFFF', '#F2F8FF', '#DDEFFF'] as [string, string, string],
        primary: ['#89BCFF', '#2E67FF'] as [string, string],
        primarySoft: ['rgba(255,255,255,0.92)', 'rgba(244,248,255,0.78)'] as [string, string],
        badge: ['#B8DBFF', '#5B90FF'] as [string, string],
        halo: ['rgba(167,208,255,0.28)', 'rgba(46,103,255,0.03)'] as [
            string,
            string,
        ],
    },
    radius: {
        sm: 12,
        md: 16,
        lg: 22,
        pill: 999,
    },
};

const darkTheme = {
    mode: 'dark' as const,
    colors: {
        background: '#02060D',
        backgroundAlt: '#07111E',
        surface: '#0D1526',
        surfaceAlt: '#101B31',
        surfaceBlue: '#122038',
        border: '#22314A',
        borderStrong: '#2F516B',
        text: '#F8FBFF',
        textMuted: '#C5D3E5',
        textSoft: '#8FA5BF',
        primary: '#2FC6F3',
        primaryDark: '#0EA5C6',
        primarySoft: '#11293A',
        primarySofter: '#0A1624',
        accent: '#67E8F9',
        success: '#1DB88A',
        successSoft: '#0E2A24',
        warning: '#E8AE58',
        warningSoft: '#2D2211',
        danger: '#F36A7E',
        dangerSoft: '#31161D',
        shadow: 'rgba(0,0,0,0.45)',
        overlay: 'rgba(3,6,13,0.3)',
        white: '#FFFFFF',
        black: '#020617',
    },
    gradients: {
        hero: ['#0F172A', '#155E75', '#22D3EE'] as [string, string, string],
        primary: ['#0EA5C6', '#2FC6F3'] as [string, string],
        primarySoft: ['#0C1527', '#13233A'] as [string, string],
        badge: ['#155E75', '#38BDF8'] as [string, string],
        halo: ['rgba(34,211,238,0.18)', 'rgba(2,6,23,0.02)'] as [
            string,
            string,
        ],
    },
    radius: {
        sm: 12,
        md: 16,
        lg: 22,
        pill: 999,
    },
};

export type AppTheme = typeof lightTheme | typeof darkTheme;

let activeTheme: AppTheme = lightTheme;

type ThemeContextValue = {
    mode: ThemeMode;
    theme: AppTheme;
    setMode: (mode: ThemeMode) => Promise<void>;
};

const ThemeContext = createContext<ThemeContextValue | undefined>(undefined);

export function ThemeProvider({ children }: { children: ReactNode }) {
    const [mode, setModeState] = useState<ThemeMode>('light');

    useEffect(() => {
        void (async () => {
            try {
                const savedMode = await AsyncStorage.getItem(STORAGE_KEY);
                if (savedMode === 'light' || savedMode === 'dark') {
                    setModeState(savedMode);
                }
            } catch {
                // ignore persistence issues and stay with default theme
            }
        })();
    }, []);

    const setMode = async (nextMode: ThemeMode) => {
        setModeState(nextMode);
        try {
            await AsyncStorage.setItem(STORAGE_KEY, nextMode);
        } catch {
            // keep in-memory change even if persistence fails
        }
    };

    const theme = mode === 'dark' ? darkTheme : lightTheme;
    activeTheme = theme;

    const value = useMemo(
        () => ({
            mode,
            theme,
            setMode,
        }),
        [mode, theme],
    );

    return createElement(ThemeContext.Provider, { value }, children);
}

export function useAppTheme() {
    const context = useContext(ThemeContext);
    if (!context) {
        throw new Error('useAppTheme must be used inside ThemeProvider');
    }

    return context.theme;
}

export function useThemeMode() {
    const context = useContext(ThemeContext);
    if (!context) {
        throw new Error('useThemeMode must be used inside ThemeProvider');
    }

    return {
        mode: context.mode,
        setMode: context.setMode,
    };
}

export const theme = new Proxy({} as AppTheme, {
    get(_target, prop) {
        return activeTheme[prop as keyof AppTheme];
    },
});

export const softShadow = {
    shadowColor: '#000000',
    shadowOpacity: 0.18,
    shadowRadius: 20,
    shadowOffset: { width: 0, height: 12 },
    elevation: 6,
} as const;
