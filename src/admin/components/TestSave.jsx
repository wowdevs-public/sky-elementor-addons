import React, { useState } from 'react';
import apiFetch from '@wordpress/api-fetch';

const TestSave = () => {
  const [result, setResult] = useState('');

  const testCreate = async () => {
    try {
      const response = await apiFetch({
        path: '/wp/v2/sky-custom-scripts',
        method: 'POST',
        data: {
          title: 'Test Script',
          status: 'publish',
          meta: {
            sky_script_type: 'js',
            sky_script_content: 'console.log("test");',
            sky_script_position: 'footer',
            sky_script_status: 'enabled',
            sky_script_display_on: ['entire_site'],
            sky_script_not_display_on: [],
            sky_script_display_special_pages: [],
            sky_script_not_display_special_pages: [],
            sky_script_display_custom_pages: [],
            sky_script_not_display_custom_pages: [],
            sky_script_display_roles: ['all_users'],
          }
        }
      });
      setResult(JSON.stringify(response, null, 2));
      console.log('Create response:', response);
    } catch (error) {
      setResult('Error: ' + error.message);
      console.error('Create error:', error);
    }
  };

  return (
    <div style={{ padding: '20px' }}>
      <button onClick={testCreate} style={{ padding: '10px 20px', fontSize: '16px' }}>
        Test Create Script
      </button>
      <pre style={{ marginTop: '20px', background: '#f5f5f5', padding: '10px' }}>
        {result}
      </pre>
    </div>
  );
};

export default TestSave;
