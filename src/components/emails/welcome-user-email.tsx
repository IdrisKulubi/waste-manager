import {
  Body,
  Button,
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

export interface WelcomeUserEmailProps {
  userName?: string;
  userEmail: string;
  temporaryPassword: string;
}

const baseUrl = process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000';
const supportEmail = process.env.SUPPORT_EMAIL || 'support@example.com';

export const WelcomeUserEmail = ({
  userName = 'there',
  userEmail = 'user@example.com',
  temporaryPassword = '••••••••',
}: WelcomeUserEmailProps) => {
  return (
    <Html>
      <Head />
      <Preview>Your Waste Manager account is ready</Preview>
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
            <Section className="mt-[20px] text-center">
              <div className="w-16 h-16 bg-green-50 text-green-700 rounded-2xl mx-auto flex items-center justify-center mb-6 text-3xl">
                👋
              </div>
            </Section>

            <Heading className="text-slate-900 text-[24px] font-bold text-center p-0 my-[10px] mx-0 tracking-tight">
              Welcome to Waste Manager
            </Heading>

            <Text className="text-slate-500 text-[14px] leading-[24px] text-center mb-8">
              Hi <strong>{userName}</strong>, <br />
              An account has been created for you. Use the details below to sign in.
            </Text>

            <Section className="bg-slate-50 border border-dashed border-slate-200 rounded-xl my-[24px] mx-auto w-full text-center py-6">
              <Text className="text-slate-400 text-[12px] uppercase font-semibold tracking-wider m-0">
                Email
              </Text>
              <Text className="text-slate-900 text-[16px] font-semibold mt-1 mb-4">
                {userEmail}
              </Text>
              <Text className="text-slate-400 text-[12px] uppercase font-semibold tracking-wider m-0">
                Temporary Password
              </Text>
              <Text className="text-2xl font-mono font-bold tracking-[0.1em] text-[#15803D] mt-1 mb-0">
                {temporaryPassword}
              </Text>
            </Section>

            <Section className="text-center my-[24px]">
              <Button
                href={`${baseUrl}/login`}
                className="bg-[#15803D] rounded-xl text-white text-[14px] font-semibold no-underline px-6 py-3"
              >
                Sign In
              </Button>
            </Section>

            <Text className="text-slate-600 text-[14px] leading-[24px] text-center">
              For your security, please <strong>change this password</strong> after your first sign-in.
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

export const renderWelcomeUserEmail = (props: WelcomeUserEmailProps) => {
  return render(<WelcomeUserEmail {...props} />);
};

export default WelcomeUserEmail;
