'use client';
import React, { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import API from '../../utils/api';

interface RecentUser {
  _id: string;
  name: string;
  email: string;
  role: string;
  createdAt?: string;
}

interface AdminStats {
  totalUsers: number;
  totalChats: number;
  totalMessages: number;
  categoryBreakdown: Record<string, number>;
  recentUsers: RecentUser[];
}

export default function AdminDashboardPage() {
  const [stats, setStats] = useState<AdminStats | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const router = useRouter();

  useEffect(() => {
    const token = localStorage.getItem('token');
    if (!token) {
      router.push('/login');
      return;
    }

    const loadStats = async () => {
      try {
        const { data } = await API.get('/admin/stats');
        setStats(data);
      } catch (err: any) {
        if (err.response?.status === 401) {
          localStorage.removeItem('token');
          router.push('/login');
        } else {
          setError(err.response?.data?.message || 'Admin access required or failed to load stats.');
        }
      } finally {
        setLoading(false);
      }
    };

    loadStats();
  }, [router]);

  return (
    <div className="min-h-screen bg-gray-950 text-white p-6">
      <div className="max-w-5xl mx-auto space-y-6">
        <div className="flex items-center justify-between border-b border-gray-800 pb-4">
          <h1 className="text-2xl font-bold text-blue-400">Admin Analytics Dashboard</h1>
          <Link
            href="/"
            className="px-4 py-2 text-sm rounded-lg bg-gray-800 hover:bg-gray-700 border border-gray-700 transition"
          >
            ← Back to Chat
          </Link>
        </div>

        {loading ? (
          <p className="text-gray-400 text-sm">Loading analytics...</p>
        ) : error ? (
          <div className="bg-red-500/20 text-red-400 p-4 rounded-xl border border-red-500/30 text-sm">
            {error}
          </div>
        ) : (
          stats && (
            <>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div className="bg-gray-900 p-5 rounded-2xl border border-gray-800">
                  <p className="text-xs uppercase text-gray-400">Total Users</p>
                  <p className="text-3xl font-bold mt-1">{stats.totalUsers}</p>
                </div>
                <div className="bg-gray-900 p-5 rounded-2xl border border-gray-800">
                  <p className="text-xs uppercase text-gray-400">Total Chats</p>
                  <p className="text-3xl font-bold mt-1">{stats.totalChats}</p>
                </div>
                <div className="bg-gray-900 p-5 rounded-2xl border border-gray-800">
                  <p className="text-xs uppercase text-gray-400">Total Messages</p>
                  <p className="text-3xl font-bold mt-1">{stats.totalMessages}</p>
                </div>
              </div>

              <div className="bg-gray-900 p-5 rounded-2xl border border-gray-800">
                <h2 className="text-base font-semibold mb-3">Chats by Category</h2>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-sm">
                  {Object.entries(stats.categoryBreakdown || {}).map(([cat, count]) => (
                    <div
                      key={cat}
                      className="bg-gray-800/70 px-4 py-3 rounded-xl border border-gray-700 flex items-center justify-between"
                    >
                      <span className="capitalize text-gray-300">{cat}</span>
                      <span className="font-bold text-blue-400">{count}</span>
                    </div>
                  ))}
                </div>
              </div>

              <div className="bg-gray-900 p-5 rounded-2xl border border-gray-800 overflow-x-auto">
                <h2 className="text-base font-semibold mb-3">Recent Users</h2>
                <table className="w-full text-left text-sm">
                  <thead>
                    <tr className="border-b border-gray-800 text-gray-400">
                      <th className="py-2 pr-4">Name</th>
                      <th className="py-2 pr-4">Email</th>
                      <th className="py-2">Role</th>
                    </tr>
                  </thead>
                  <tbody>
                    {stats.recentUsers.map((u) => (
                      <tr key={u._id} className="border-b border-gray-800/60">
                        <td className="py-2.5 pr-4">{u.name}</td>
                        <td className="py-2.5 pr-4 text-gray-300">{u.email}</td>
                        <td className="py-2.5">
                          <span
                            className={`px-2 py-0.5 rounded text-xs ${
                              u.role === 'admin'
                                ? 'bg-blue-600/30 text-blue-300'
                                : 'bg-gray-800 text-gray-400'
                            }`}
                          >
                            {u.role}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </>
          )
        )}
      </div>
    </div>
  );
}