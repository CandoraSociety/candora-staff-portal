import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { base44 } from '@/api/base44Client';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Badge } from '@/components/ui/badge';
import { LogIn, LogOut, Clock, CheckCircle, ArrowLeft, User, Calendar, X, FileText, ClipboardCheck } from 'lucide-react';
import moment from 'moment';
import PortalProfile from './PortalProfile';
import PortalShiftSignup from './PortalShiftSignup';
import PortalDocuments from './PortalDocuments';
import PortalAvailability from './PortalAvailability';

export default function PortalSignIn({ onBack, onAuthenticated }) {
  if (!onBack) onBack = () => {};
  if (!onAuthenticated) onAuthenticated = () => {};
  const [showProfile, setShowProfile] = useState(false);
  const [showShifts, setShowShifts] = useState(false);
  const [showDocuments, setShowDocuments] = useState(false);
  const [showAvailability, setShowAvailability] = useState(false);
  const [showForgotPassword, setShowForgotPassword] = useState(false);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [step, setStep] = useState('lookup'); // 'lookup' | 'action' | 'success' | 'forgot'
  const [foundVolunteer, setFoundVolunteer] = useState(null);
  const [activeLog, setActiveLog] = useState(null);
  const [selectedPosition, setSelectedPosition] = useState('');
  const [error, setError] = useState('');
  const [successMsg, setSuccessMsg] = useState('');
  const queryClient = useQueryClient();

  const { data: positions = [] } = useQuery({
    queryKey: ['positions-portal'],
    queryFn: () => base44.entities.VolunteerPosition.filter({ status: 'open' }),
  });

  const handleLookup = async () => {
    setError('');
    setSuccessMsg('');
    if (!email.trim()) { setError('Please enter your email.'); return; }

    const volunteers = await base44.entities.Volunteer.filter({ email: email.trim().toLowerCase() });
    if (volunteers.length === 0) {
      setError('No volunteer found with that email address. Please register first.');
      return;
    }

    const vol = volunteers[0];

    // Check password
    if (!vol.password_hash) {
      setError('No password set. Please contact the coordinator.');
      return;
    }

    // Hash the entered password
    const encoder = new TextEncoder();
    const data = encoder.encode(password);
    const hashBuffer = await crypto.subtle.digest('SHA-256', data);
    const hashArray = Array.from(new Uint8Array(hashBuffer));
    const enteredHash = hashArray.map(b => b.toString(16).padStart(2, '0')).join('');

    if (enteredHash !== vol.password_hash) {
      setError('Incorrect password.');
      return;
    }

    if (vol.status === 'suspended') {
      setError('Your account is currently suspended. Please contact the coordinator.');
      return;
    }

    if (vol.status !== 'active') {
      setError('Your account is not yet active. Please wait for approval.');
      return;
    }

    // Check for active sign-in
    const activeLogs = await base44.entities.VolunteerTimeLog.filter({ volunteer_id: vol.id, status: 'signed_in' });

    // Notify parent of authenticated volunteer
    onAuthenticated(vol.id, vol);

    setFoundVolunteer(vol);
    setActiveLog(activeLogs[0] || null);
    setStep('action');
  };

  const signInMutation = useMutation({
    mutationFn: async () => {
      const now = new Date().toISOString();
      return base44.entities.VolunteerTimeLog.create({
        volunteer_id: foundVolunteer.id,
        volunteer_name: `${foundVolunteer.first_name} ${foundVolunteer.last_name}`,
        position_id: selectedPosition || null,
        position_title: selectedPosition
          ? (positions.find(p => p.id === selectedPosition)?.title || 'General')
          : 'General Volunteering',
        sign_in_time: now,
        date: moment().format('YYYY-MM-DD'),
        status: 'signed_in',
      });
    },
    onSuccess: () => {
      setSuccessMsg(`Signed in successfully! Welcome, ${foundVolunteer.first_name}!`);
      setStep('success');
      setEmail(''); setPassword(''); setFoundVolunteer(null); setSelectedPosition('');
    },
  });

  const signOutMutation = useMutation({
    mutationFn: async () => {
      const now = new Date().toISOString();
      const signIn = moment(activeLog.sign_in_time);
      const signOut = moment(now);
      const hours = Math.round(signOut.diff(signIn, 'minutes') / 60 * 100) / 100;

      await base44.entities.VolunteerTimeLog.update(activeLog.id, {
        sign_out_time: now,
        total_hours: hours,
        status: 'completed',
      });

      // Update volunteer total_hours
      const newTotal = (foundVolunteer.total_hours || 0) + hours;
      await base44.entities.Volunteer.update(foundVolunteer.id, { total_hours: Math.round(newTotal * 100) / 100 });
    },
    onSuccess: () => {
      const hours = Math.round(moment().diff(moment(activeLog.sign_in_time), 'minutes') / 60 * 100) / 100;
      setSuccessMsg(`Signed out successfully! Total time: ${hours} hours`);
      setStep('success');
      setEmail(''); setPassword(''); setFoundVolunteer(null); setActiveLog(null);
    },
  });

  const reset = () => {
    setStep('lookup');
    setEmail(''); setPassword(''); setFoundVolunteer(null); setActiveLog(null);
    setError(''); setSelectedPosition('');
    setSuccessMsg('');
    setShowForgotPassword(false);
  };

  const handleForgotPassword = async () => {
    setError('');
    if (!email.trim()) { setError('Please enter your email address.'); return; }

    const volunteers = await base44.entities.Volunteer.filter({ email: email.trim().toLowerCase() });
    if (volunteers.length === 0) {
      // Don't reveal if email exists - show generic success for security
      setSuccessMsg('If an account exists with that email, a password reset link has been sent.');
      setShowForgotPassword(false);
      return;
    }

    const vol = volunteers[0];
    // Generate a temporary reset token (simple approach - in production use proper tokens)
    const resetToken = btoa(`${vol.id}-${Date.now()}`);
    
    // Send reset email via backend function
    try {
      await base44.functions.invoke('sendRejectionEmail', {
        to: vol.email,
        subject: 'Password Reset Request - Candora Society',
        body: `Hello ${vol.first_name},\n\nYou requested a password reset for your volunteer portal account.\n\nPlease contact the volunteer coordinator to reset your password.\n\nThank you,\nCandora Society Team`
      });
      setSuccessMsg('Password reset instructions have been sent to your email.');
      setShowForgotPassword(false);
    } catch (err) {
      setError('Failed to send reset email. Please contact the coordinator.');
    }
  };

  const now = moment();

  return (
    <Card className="w-full max-w-md shadow-2xl border-0">
      <CardHeader className="bg-gradient-to-r from-primary/20 to-primary/5 rounded-t-lg text-center py-6">
        <CardTitle className="text-foreground text-2xl font-display font-bold flex items-center justify-center gap-2">
          <Clock className="w-6 h-6 text-primary" />
          Volunteer Sign In / Out
        </CardTitle>
      </CardHeader>
      <CardContent className="p-6 space-y-4">
        {successMsg && (
          <div className="bg-green-50 border border-green-200 rounded-lg p-4 flex items-center gap-3 text-green-800">
            <CheckCircle className="w-5 h-5 text-green-600 shrink-0" />
            <p className="text-sm font-medium">{successMsg}</p>
          </div>
        )}

        {step === 'forgot' && (
          <>
            <div className="text-center mb-4">
              <h3 className="text-lg font-semibold mb-2">Reset Password</h3>
              <p className="text-sm text-muted-foreground">
                Enter your email address and we'll send you instructions to reset your password.
              </p>
            </div>
            <div>
              <Label className="text-foreground font-medium">Email Address</Label>
              <Input
                type="email"
                placeholder="your.email@example.com"
                value={email}
                onChange={e => setEmail(e.target.value)}
                onKeyDown={e => e.key === 'Enter' && handleForgotPassword()}
                className="mt-1"
              />
            </div>
            {error && <p className="text-sm text-destructive bg-destructive/10 rounded p-2">{error}</p>}
            {successMsg && (
              <div className="bg-green-50 border border-green-200 rounded-lg p-4 flex items-center gap-3 text-green-800">
                <CheckCircle className="w-5 h-5 text-green-600 shrink-0" />
                <p className="text-sm font-medium">{successMsg}</p>
              </div>
            )}
            <div className="flex gap-2">
              <Button
                variant="outline"
                className="flex-1"
                onClick={() => { setStep('lookup'); setError(''); setSuccessMsg(''); }}
              >
                Back
              </Button>
              <Button
                className="flex-1 bg-primary text-primary-foreground hover:bg-primary/90"
                onClick={handleForgotPassword}
              >
                Send Reset Link
              </Button>
            </div>
          </>
        )}

        {step === 'lookup' && (
          <>
            <div>
              <Label className="text-foreground font-medium">Email Address</Label>
              <Input
                type="email"
                placeholder="your.email@example.com"
                value={email}
                onChange={e => setEmail(e.target.value)}
                onKeyDown={e => e.key === 'Enter' && handleLookup()}
                className="mt-1"
              />
            </div>
            <div>
              <Label className="text-foreground font-medium">Password</Label>
              <Input
                type="password"
                placeholder="Enter your password"
                value={password}
                onChange={e => setPassword(e.target.value)}
                onKeyDown={e => e.key === 'Enter' && handleLookup()}
                className="mt-1"
              />
            </div>
            <div className="text-right">
              <button
                type="button"
                onClick={() => { setStep('forgot'); setError(''); }}
                className="text-sm text-primary hover:underline"
              >
                Forgot password?
              </button>
            </div>
            {error && <p className="text-sm text-destructive bg-destructive/10 rounded p-2">{error}</p>}
            <Button
              className="w-full bg-primary text-primary-foreground hover:bg-primary/90 font-semibold"
              onClick={handleLookup}
            >
              Continue
            </Button>
          </>
        )}

        {step === 'action' && foundVolunteer && (
          <>
            <div className="text-center py-2">
              <div className="w-16 h-16 rounded-full bg-primary/10 flex items-center justify-center mx-auto mb-2 text-2xl font-bold text-primary">
                {foundVolunteer.first_name?.[0]}{foundVolunteer.last_name?.[0]}
              </div>
              <h3 className="text-lg font-bold font-display">{foundVolunteer.first_name} {foundVolunteer.last_name}</h3>
              <Badge className="mt-1">{foundVolunteer.volunteer_type}</Badge>
            </div>

            {activeLog ? (
              <div className="space-y-4">
                <div className="bg-amber-50 border border-amber-200 rounded-lg p-4 text-center">
                  <p className="text-amber-800 font-medium text-sm">Currently signed in since</p>
                  <p className="text-amber-900 font-bold">{moment(activeLog.sign_in_time).format('h:mm A')}</p>
                  <p className="text-amber-700 text-xs">{activeLog.position_title}</p>
                </div>
                <Button
                  className="w-full bg-accent text-accent-foreground hover:bg-accent/90 font-semibold gap-2"
                  onClick={() => signOutMutation.mutate()}
                  disabled={signOutMutation.isPending}
                >
                  <LogOut className="w-4 h-4" />
                  {signOutMutation.isPending ? 'Signing out...' : 'Sign Out'}
                </Button>
              </div>
            ) : (
              <div className="space-y-4">
                <div>
                  <Label className="font-medium">Position / Role (optional)</Label>
                  <Select value={selectedPosition} onValueChange={setSelectedPosition}>
                    <SelectTrigger className="mt-1">
                      <SelectValue placeholder="Select position" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="general">General Volunteering</SelectItem>
                      {positions.map(p => (
                        <SelectItem key={p.id} value={p.id}>{p.title}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <Button
                  className="w-full bg-primary text-primary-foreground hover:bg-primary/90 font-semibold gap-2"
                  onClick={() => signInMutation.mutate()}
                  disabled={signInMutation.isPending}
                >
                  <LogIn className="w-4 h-4" />
                  {signInMutation.isPending ? 'Signing in...' : 'Sign In'}
                </Button>
              </div>
            )}

            <div className="grid grid-cols-2 gap-2 pt-4 border-t">
              <Button
                variant="outline"
                className="gap-2"
                onClick={() => setShowProfile(true)}
              >
                <User className="w-4 h-4" />
                My Profile
              </Button>
              <Button
                variant="outline"
                className="gap-2"
                onClick={() => setShowShifts(true)}
              >
                <Calendar className="w-4 h-4" />
                View Shifts
              </Button>
            </div>
            <Button
              variant="outline"
              className="w-full gap-2 mt-2"
              onClick={() => setShowAvailability(true)}
            >
              <ClipboardCheck className="w-4 h-4" />
              Edit My Availability
            </Button>
            <Button
              variant="outline"
              className="w-full gap-2 mt-2"
              onClick={() => setShowDocuments(true)}
            >
              <FileText className="w-4 h-4" />
              Resources & Documents
            </Button>
            <Button variant="ghost" className="w-full text-muted-foreground" onClick={onBack}>
              <ArrowLeft className="w-4 h-4 mr-2" />
              Back to Home
            </Button>
          </>
        )}

        {step === 'success' && (
          <div className="text-center py-8">
            <Button
              className="bg-primary text-primary-foreground hover:bg-primary/90 font-semibold"
              onClick={onBack}
            >
              Back to Home
            </Button>
          </div>
        )}

        {/* Profile Popup */}
        {showProfile && foundVolunteer && (
          <div className="fixed inset-0 bg-black/50 flex items-center justify-center p-4 z-50" onClick={() => setShowProfile(false)}>
            <div className="max-w-2xl w-full max-h-[90vh] overflow-y-auto" onClick={e => e.stopPropagation()}>
              <PortalProfile volunteerId={foundVolunteer.id} portalPassword={password} onBack={() => setShowProfile(false)} />
            </div>
          </div>
        )}

        {/* Shifts Popup */}
        {showShifts && foundVolunteer && (
          <div className="fixed inset-0 bg-black/50 flex items-center justify-center p-4 z-50" onClick={() => setShowShifts(false)}>
            <div className="max-w-4xl w-full max-h-[90vh] overflow-y-auto" onClick={e => e.stopPropagation()}>
              <PortalShiftSignup volunteerId={foundVolunteer.id} onBack={() => setShowShifts(false)} />
            </div>
          </div>
        )}

        {/* Documents Popup */}
        {showDocuments && foundVolunteer && (
          <div className="fixed inset-0 bg-black/50 flex items-center justify-center p-4 z-50" onClick={() => setShowDocuments(false)}>
            <div className="max-w-5xl w-full max-h-[90vh] overflow-y-auto" onClick={e => e.stopPropagation()}>
              <PortalDocuments volunteerId={foundVolunteer.id} onBack={() => setShowDocuments(false)} />
            </div>
          </div>
        )}

        {/* Availability Popup */}
        {showAvailability && foundVolunteer && (
          <div className="fixed inset-0 bg-black/50 flex items-center justify-center p-4 z-50" onClick={() => setShowAvailability(false)}>
            <div className="max-w-3xl w-full max-h-[90vh] overflow-y-auto" onClick={e => e.stopPropagation()}>
              <PortalAvailability volunteerId={foundVolunteer.id} onBack={() => setShowAvailability(false)} />
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
}