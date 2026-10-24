#!/usr/bin/env python3
"""No secrets, provider requests or academic reads in automated public smoke."""
import urllib.error
import urllib.request

class NoRedirect(urllib.request.HTTPRedirectHandler):
    def redirect_request(self,*args,**kwargs):return None

def main():
    opener=urllib.request.build_opener(NoRedirect())
    expected={'/':200,'/api/health':200,'/api/ready':200,
              '/api/auth/me':401,'/api/oral-exam/status':401,
              '/api/lecture-scribe/jobs':401,'/api/chatbot/shared/documents':401}
    for path,status in expected.items():
        request=urllib.request.Request('https://staging.edufusion.tech'+path,
                                       headers={'User-Agent':'EduFusion-Staging-Smoke'})
        try:
            with opener.open(request,timeout=8) as response:actual=response.status
        except urllib.error.HTTPError as error:actual=error.code
        if actual!=status:raise SystemExit(1)
    print('public_staging_auth_and_health_smoke_passed')

if __name__=='__main__':main()
