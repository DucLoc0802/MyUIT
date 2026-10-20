import Image from 'next/image';

export function UitLogo() {
  return (
    <Image
      className="brand-mark"
      src="/branding/uit-logo.svg"
      alt="Logo UIT"
      width={35}
      height={35}
      unoptimized
    />
  );
}
