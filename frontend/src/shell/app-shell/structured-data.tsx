export function StructuredData() {
  const data = {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'WebSite',
        name: 'MyUIT',
        url: 'https://myuit.vercel.app',
        inLanguage: 'vi',
      },
      {
        '@type': 'WebApplication',
        name: 'MyUIT',
        url: 'https://myuit.vercel.app',
        applicationCategory: 'EducationalApplication',
        operatingSystem: 'Web',
        inLanguage: 'vi',
        description:
          'Bộ công cụ học tập dành cho sinh viên UIT: đăng ký học phần, thời khóa biểu, tra cứu môn học, kế hoạch học tập.',
        offers: {
          '@type': 'Offer',
          price: '0',
          priceCurrency: 'VND',
        },
      },
    ],
  };

  return (
    <script
      type="application/ld+json"
      dangerouslySetInnerHTML={{ __html: JSON.stringify(data) }}
    />
  );
}
