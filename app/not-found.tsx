import Link from 'next/link';
import { Gate } from '@/components/forms';
export default function NotFound() {
  return (
    <Gate
      line={
        <>
          Loose
          <br />
          end
        </>
      }
    >
      <div className="box">
        <h1>Nothing here</h1>
        <p>This page does not exist, or it was not shared with you.</p>
        <Link className="btn ink" href="/home">
          Go to your loops
        </Link>
      </div>
    </Gate>
  );
}
