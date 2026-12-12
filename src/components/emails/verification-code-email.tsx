import {
  Body,
  Container,
  Head,
  Heading,
  Html,
  Link,
  Preview,
  Section,
  Text,
  render,
  Tailwind,
} from '@react-email/components';

export interface VerificationCodeEmailProps {
  verificationCode: string;
  userEmail: string;
}

const baseUrl = process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000';
const supportEmail = process.env.SUPPORT_EMAIL || 'support@example.com';

export const VerificationCodeEmail = ({
  verificationCode = '123456',
  userEmail = 'user@example.com',
}: VerificationCodeEmailProps) => {
  return (
    <Html>
      <Head />
      <Preview>Your Waste Manager Verification Code</Preview>
      <Tailwind
        config={{
          theme: {
            extend: {
              colors: {
                brand: {
                  green: '#15803D',
                  teal: '#00D0AB',
                  dark: '#1e293b',
                  light: '#f8fafc',
                },
              },
            },
          },
        }}
      >
        <Body className="bg-slate-50 font-sans my-auto mx-auto px-2">
          <Container className="border border-solid border-slate-200 rounded-2xl my-[40px] mx-auto p-[20px] max-w-[465px] bg-white shadow-xl">
            {/* Logo/Header Section */}
            <Section className="mt-[20px] text-center">
              <div className="w-16 h-16 bg-green-50 text-green-700 rounded-2xl mx-auto flex items-center justify-center mb-6 text-3xl">
                🔐
              </div>
            </Section>

            <Heading className="text-slate-900 text-[24px] font-bold text-center p-0 my-[10px] mx-0 tracking-tight">
              Verify Your Email
            </Heading>

            <Text className="text-slate-500 text-[14px] leading-[24px] text-center mb-8">
              Welcome to <strong>Waste Manager</strong>. <br />
              Please use the code below to complete your registration.
            </Text>

            <Section className="bg-slate-50 border border-dashed border-slate-200 rounded-xl my-[24px] mx-auto w-full text-center py-6">
              <Text className="text-4xl font-mono font-bold tracking-[0.25em] text-[#15803D] m-0">
                {verificationCode}
              </Text>
              <Text className="text-slate-400 text-[12px] uppercase font-semibold tracking-wider mt-2 mb-0">
                Verification Code
              </Text>
            </Section>

            <Text className="text-slate-600 text-[14px] leading-[24px] text-center">
              This code will expire in 15 minutes. If you didn&apos;t request this code, you can safely ignore this email.
            </Text>

            <Section className="text-center mt-[32px] mb-[32px]">
              <div className="h-px w-full bg-slate-100" />
            </Section>

            <Text className="text-slate-400 text-[12px] leading-[20px] text-center">
              Best regards,<br />
              <strong>The Waste Manager Team</strong>
            </Text>

            <Text className="text-center mt-4">
              <Link
                href={baseUrl}
                className="text-[#15803D] text-[12px] font-medium no-underline hover:underline"
              >
                Visit Portal
              </Link>
            </Text>
          </Container>

          <Text className="text-slate-400 text-[11px] leading-[20px] text-center mt-4 mb-10 max-w-[400px] mx-auto">
            This email was sent to <span className="text-slate-500">{userEmail}</span>. <br />
            For support, contact: <Link href={`mailto:${supportEmail}`} className="text-[#15803D] no-underline">{supportEmail}</Link><br />
            © {new Date().getFullYear()} Waste Manager. All rights reserved.
          </Text>
        </Body>
      </Tailwind>
    </Html>
  );
};

export const renderVerificationCodeEmail = (props: VerificationCodeEmailProps) => {
  return render(<VerificationCodeEmail {...props} />);
};

export default VerificationCodeEmail;
