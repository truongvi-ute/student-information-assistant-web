import Head from "next/head";
import { ProfileView } from "@/components/profile/ProfileView";
import { useAuth } from "@/contexts/AuthContext";

export default function ProfilePage() {
  const { user } = useAuth();

  return (
    <>
      <Head>
        <title>Thông tin cá nhân | UTEChatBot HCMUTE</title>
      </Head>
      {user && <ProfileView key={user.id} accountId={String(user.id)} />}
    </>
  );
}
