// Curated design/taxonomy foundation from the owner's brief, not imported course mappings.
export const solidFamilies = {
  java: ['#A84B14', '#FFFFFF', '#B45309', '#FFFFFF'],
  green: ['#166534', '#FFFFFF', '#18713B', '#FFFFFF'],
  blue: ['#1D4ED8', '#FFFFFF', '#295EDB', '#FFFFFF'],
  rose: ['#9F2D3F', '#FFFFFF', '#AD354C', '#FFFFFF'],
  yellow: ['#FACC15', '#1F2937', '#D9AC10', '#111827'],
  purple: ['#7E22CE', '#FFFFFF', '#8536C4', '#FFFFFF'],
  indigo: ['#4338CA', '#FFFFFF', '#5145CD', '#FFFFFF'],
  neutral: ['#334155', '#FFFFFF', '#475569', '#FFFFFF'],
  teal: ['#0F766E', '#FFFFFF', '#0F766E', '#FFFFFF'],
  sky: ['#0369A1', '#FFFFFF', '#066A9C', '#FFFFFF'],
  coral: ['#B93816', '#FFFFFF', '#B54820', '#FFFFFF'],
  red: ['#B91C1C', '#FFFFFF', '#B83838', '#FFFFFF'],
  magenta: ['#A21CAF', '#FFFFFF', '#A82591', '#FFFFFF'],
  lime: ['#3F6212', '#FFFFFF', '#4B6B20', '#FFFFFF'],
  cyan: ['#155E75', '#FFFFFF', '#176C85', '#FFFFFF'],
  ochre: ['#854D0E', '#FFFFFF', '#9A5C11', '#FFFFFF'],
} as const;
export type TechnologyCategory =
  | 'language'
  | 'runtime'
  | 'framework-library'
  | 'database-platform'
  | 'development-tool'
  | 'development-platform'
  | 'vendor'
  | 'operating-system'
  | 'hardware-platform'
  | 'markup-style'
  | 'graphics-platform'
  | 'technique'
  | 'enterprise-platform';
export interface Technology {
  id: string;
  name: string;
  slug: string;
  category: TechnologyCategory;
  aliases: readonly string[];
  active: boolean;
  color: keyof typeof solidFamilies;
}
const technology = (
  id: string,
  name: string,
  category: TechnologyCategory,
  color: Technology['color'],
  aliases: string[] = [],
): Technology => ({
  id,
  name,
  slug: id,
  category,
  color,
  aliases,
  active: true,
});
export const technologies: readonly Technology[] = [
  technology('java', 'Java', 'language', 'java'),
  technology('nodejs', 'Node.js', 'runtime', 'green', ['NodeJS', 'Node JS']),
  technology('python', 'Python', 'language', 'blue'),
  technology('sql-server', 'SQL Server', 'database-platform', 'rose', [
    'MS SQL Server',
    'Microsoft SQL Server',
  ]),
  technology('javascript', 'JavaScript', 'language', 'yellow', ['Java Script']),
  technology('csharp', 'C#', 'language', 'purple', ['C Sharp']),
  technology('c', 'C', 'language', 'neutral'),
  technology('cpp', 'C++', 'language', 'indigo'),
  technology('php', 'PHP', 'language', 'purple'),
  technology('r', 'R', 'language', 'sky'),
  technology('matlab', 'MATLAB', 'language', 'coral'),
  technology('scala', 'Scala', 'language', 'red'),
  technology('assembly', 'Assembly', 'language', 'neutral', ['hợp ngữ']),
  technology('vhdl', 'VHDL', 'language', 'indigo'),
  technology('verilog', 'Verilog', 'language', 'purple'),
  technology('spring', 'Spring', 'framework-library', 'green'),
  technology('spring-boot', 'Spring Boot', 'framework-library', 'green'),
  technology('aspnet', 'ASP.NET', 'framework-library', 'purple', ['ASP Net']),
  technology('dotnet', '.NET', 'development-platform', 'purple'),
  technology('java-ee', 'Java EE', 'enterprise-platform', 'java', [
    'J2EE',
    'Java Enterprise',
  ]),
  technology('xamarin', 'Xamarin', 'framework-library', 'blue'),
  technology('numpy', 'NumPy', 'framework-library', 'sky'),
  technology('pandas', 'Pandas', 'framework-library', 'indigo'),
  technology('react', 'React', 'framework-library', 'cyan'),
  technology('react-native', 'React Native', 'framework-library', 'cyan'),
  technology('sql', 'SQL', 'language', 'teal'),
  technology('postgresql', 'PostgreSQL', 'database-platform', 'sky', [
    'Postgre SQL',
  ]),
  technology('mysql', 'MySQL', 'database-platform', 'teal'),
  technology('oracle-database', 'Oracle Database', 'database-platform', 'red', [
    'Oracle',
  ]),
  technology('hadoop', 'Hadoop', 'database-platform', 'ochre'),
  technology('spark', 'Spark', 'database-platform', 'coral'),
  technology('quartus', 'Quartus', 'development-tool', 'indigo'),
  technology('maple', 'Maple', 'development-tool', 'red'),
  technology('eviews', 'EViews', 'development-tool', 'sky'),
  technology('spss', 'SPSS', 'development-tool', 'blue'),
  technology('excel', 'Excel', 'development-tool', 'green'),
  technology('sap', 'SAP', 'enterprise-platform', 'blue'),
  technology('odoo', 'Odoo', 'enterprise-platform', 'purple'),
  technology('android', 'Android', 'operating-system', 'lime'),
  technology('ios', 'iOS', 'operating-system', 'neutral'),
  technology('linux', 'Linux', 'operating-system', 'ochre'),
  technology('windows', 'Windows', 'operating-system', 'blue'),
  technology('fpga', 'FPGA', 'hardware-platform', 'magenta', ['FPGAs']),
  technology('cisco', 'Cisco', 'vendor', 'cyan'),
  technology('directx', 'DirectX', 'graphics-platform', 'green'),
  technology('direct3d', 'Direct3D', 'graphics-platform', 'green'),
  technology('unity', 'Unity', 'graphics-platform', 'neutral'),
  technology('html', 'HTML', 'markup-style', 'coral'),
  technology('xhtml', 'XHTML', 'markup-style', 'coral'),
  technology('css', 'CSS', 'markup-style', 'blue'),
  technology('prolog', 'Prolog', 'language', 'rose'),
  technology('ajax', 'Ajax', 'technique', 'teal'),
];
export function resolveTechnology(value: string) {
  const key = value.normalize('NFC').trim().toLowerCase();
  return technologies.find((t) =>
    [t.id, t.name, ...t.aliases].some(
      (alias) => alias.normalize('NFC').toLowerCase() === key,
    ),
  );
}
export function technologyColors(id: string) {
  const family = resolveTechnology(id)?.color ?? 'neutral';
  const [lightBackground, lightForeground, darkBackground, darkForeground] =
    solidFamilies[family];
  return { lightBackground, lightForeground, darkBackground, darkForeground };
}
export function contrastRatio(first: string, second: string) {
  const luminance = (hex: string) => {
    if (!/^#[\da-f]{6}$/i.test(hex))
      throw new Error('Expected six-digit HEX color');
    const channels = [1, 3, 5].map((start) => {
      const value = parseInt(hex.slice(start, start + 2), 16) / 255;
      return value <= 0.04045
        ? value / 12.92
        : ((value + 0.055) / 1.055) ** 2.4;
    });
    return (
      channels[0]! * 0.2126 + channels[1]! * 0.7152 + channels[2]! * 0.0722
    );
  };
  const a = luminance(first),
    b = luminance(second);
  return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
}
export interface PublishedTechnology {
  id: string;
  name: string;
}
