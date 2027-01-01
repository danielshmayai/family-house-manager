import nextVitals from 'eslint-config-next/core-web-vitals'

const config = [
  ...nextVitals,
  { ignores: ['.next/**', 'coverage/**', 'public/**', 'next-env.d.ts'] },
  {
    rules: {
      'react/no-unescaped-entities': 'off',
      // Every page loads its data in an effect; the rule flags that whole pattern
      'react-hooks/set-state-in-effect': 'off',
    },
  },
]
export default config
